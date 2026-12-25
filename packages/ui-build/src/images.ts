import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { renderer } from './render-cache.js';
import sharp from 'sharp';
import { assets, hash } from './assets.js';
import { escape, options, type SiteConfig } from './site.js';
import {
    defineIcon,
    pngFilename,
    type IconConfig,
    type IconSource,
    type IconVariant
} from './icons.js';
import type { faviconPlan } from './favicon.js';

export type Emit = (name: string, data: Buffer | string) => void;
type GetAsset = ReturnType<typeof assets>;
const dataUrl = (png: Buffer) =>
    'data:image/png;base64,' + png.toString('base64');
const svg = (body: string, w = 512, h = w) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '">' +
    body +
    '</svg>';

let inkscapeVersion: string | undefined;
async function outlined(
    input: string,
    font: Buffer,
    root: string,
    cache: boolean,
    maxWidth: number
) {
    const version = (inkscapeVersion ??= execFileSync(
        'inkscape',
        ['--version'],
        {
            encoding: 'utf8'
        }
    ));
    return (
        await renderer(root, cache)(
            ['paths', version, input, font, maxWidth],
            async () => {
                const dir = await mkdtemp(join(tmpdir(), 'ui-build-'));
                try {
                    await writeFile(join(dir, 'SpaceGrotesk.ttf'), font);
                    await writeFile(
                        join(dir, 'fonts.conf'),
                        '<fontconfig><dir>' +
                            escape(dir) +
                            '</dir><cachedir>' +
                            escape(dir) +
                            '/cache</cachedir></fontconfig>'
                    );
                    await writeFile(join(dir, 'input.svg'), input);
                    const settings = {
                        cwd: dir,
                        env: {
                            ...process.env,
                            FONTCONFIG_FILE: join(dir, 'fonts.conf')
                        },
                        timeout: 30000
                    };
                    const measured = Number(
                        execFileSync(
                            'inkscape',
                            ['input.svg', '--query-id=label', '--query-width'],
                            settings
                        )
                            .toString()
                            .trim()
                            .split('\n')
                            .at(-1)
                    );
                    if (!Number.isFinite(measured) || measured <= 0)
                        throw Error(
                            'Could not measure the label with Inkscape'
                        );
                    if (measured > maxWidth) {
                        const fitted = input.replace(
                            /id="label" font-size="([0-9.]+)"/,
                            (_, size) =>
                                'id="label" font-size="' +
                                ((Number(size) * maxWidth) / measured).toFixed(
                                    3
                                ) +
                                '"'
                        );
                        await writeFile(join(dir, 'input.svg'), fitted);
                    }
                    execFileSync(
                        'inkscape',
                        [
                            'input.svg',
                            '--export-text-to-path',
                            '--export-plain-svg',
                            '--export-filename=output.svg'
                        ],
                        settings
                    );
                    const output = await readFile(
                        join(dir, 'output.svg'),
                        'utf8'
                    );
                    if (/<text\b/.test(output))
                        throw new Error('Inkscape did not outline text');
                    return Buffer.from(output);
                } finally {
                    await rm(dir, { recursive: true, force: true });
                }
            }
        )
    ).toString();
}

async function sourceData(
    source: IconSource,
    root: string,
    get: GetAsset,
    cache: boolean
) {
    if (source.source !== undefined)
        return readFile(resolve(root, source.source));
    if (source.catalog) return get(source.catalog);
    const clean = (await get('clean'))
        .toString()
        .replace(/^[\s\S]*?<svg\b/, '<svg');
    const size = 80;
    const input = svg(
        '<g transform="translate(0,-20)">' +
            clean +
            '</g><text fill="currentColor" stroke="currentColor" x="256" y="442" text-anchor="middle" font-family="Space Grotesk" id="label" font-size="' +
            size +
            '" font-weight="800">' +
            escape(source.text) +
            '</text>'
    );
    const paths = await outlined(input, await get('font'), root, cache, 440);
    // Inkscape can omit the default black fill entirely. Target only the
    // outlined label so the mark's black/white mask stays intact.
    return Buffer.from(
        paths.replace(
            /<svg\b[^>]*>/,
            tag =>
                tag +
                '<style>#label,#label path{fill:currentColor!important;stroke:currentColor!important}</style>'
        )
    );
}

async function variantSVG(
    data: Buffer,
    variant: IconVariant,
    get: GetAsset,
    favicon = false
) {
    const isSvg = /<svg\b/.test(data.toString('utf8', 0, 1024));
    const original = isSvg
        ? data.toString().replace(/^[\s\S]*?<svg\b/, '<svg')
        : svg(
              '<image width="512" height="512" href="' +
                  dataUrl(await sharp(data).png().toBuffer()) +
                  '"/>'
          );
    if (favicon && !original.includes('currentColor')) {
        const art = await sharp(data)
            .resize(448, 448, { fit: 'contain', background: 'transparent' })
            .png()
            .toBuffer();
        // Transparent padding should not influence the contrast of visible ink.
        const pixels = await sharp(art)
            .toColourspace('srgb')
            .ensureAlpha()
            .raw()
            .toBuffer();
        let weight = 0,
            luminance = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            const alpha = pixels[i + 3];
            weight += alpha;
            luminance +=
                alpha *
                (0.2126 * pixels[i] +
                    0.7152 * pixels[i + 1] +
                    0.0722 * pixels[i + 2]);
        }
        const light = luminance > 128 * weight;
        const backing = light ? '#131b24' : 'white';
        return svg(
            '<rect width="512" height="512" fill="' +
                backing +
                '"/><image x="32" y="32" width="448" height="448" href="' +
                dataUrl(art) +
                '"/>'
        );
    }
    const color = variant.split('-')[0];
    const inverse = variant.endsWith('-inverted');
    if (!inverse && color === 'color' && !original.includes('currentColor'))
        return original;
    if (!inverse && color !== 'color' && original.includes('currentColor'))
        return original.replaceAll('currentColor', color);
    const background =
        color === 'color'
            ? '<image width="512" height="512" href="' +
              dataUrl(await get('background')) +
              '"/>'
            : '<rect width="512" height="512" fill="' + color + '"/>';
    const alpha = await sharp(data, { density: isSvg ? 192 : 72 })
        .resize(1024, 1024, { fit: 'contain', background: 'transparent' })
        .ensureAlpha()
        .extractChannel('alpha')
        .raw()
        .toBuffer();
    if (inverse)
        for (let i = 0; i < alpha.length; i++) alpha[i] = 255 - alpha[i];
    const mask = await sharp(alpha, {
        raw: { width: 1024, height: 1024, channels: 1 }
    })
        .png()
        .toBuffer();
    return svg(
        '<mask id="ink"><image width="512" height="512" href="' +
            dataUrl(mask) +
            '"/></mask><g mask="url(#ink)">' +
            background +
            '</g>'
    );
}

export async function buildIcons(
    site: SiteConfig,
    root: string,
    emit: Emit,
    fav: ReturnType<typeof faviconPlan>
) {
    const get = assets(site, root);
    const settings = options(site.assets);
    const cache = settings.cache !== false;
    const cached = renderer(root, cache);
    async function paint(data: Buffer, v: IconVariant, tab = false) {
        const gradient =
            v.startsWith('color') &&
            (!tab || data.includes('currentColor')) &&
            (data.includes('currentColor') || v.endsWith('-inverted'))
                ? await get('background')
                : '';
        return cached(
            [tab ? 'favicon' : 'variant', data, v, gradient],
            async () => Buffer.from(await variantSVG(data, v, get, tab))
        );
    }
    const prefix = (settings.output ?? 'assets/brand').replace(
        /^\/+|\/+$/g,
        ''
    );

    if (fav.length) {
        const data = await sourceData(fav[0].icon, root, get, cache);
        for (const item of fav) {
            if ('variant' in item)
                emit(
                    item.link.href.split('/').pop()!,
                    await paint(data, item.variant, true)
                );
            else
                emit(
                    'favicon-32x32.png',
                    await cached(['fallback', data], async () =>
                        sharp(await paint(data, 'black', true))
                            .resize(32)
                            .flatten({ background: '#fff' })
                            .png()
                            .toBuffer()
                    )
                );
        }
    }
    if (site.icon === false) {
        if (site.manifest !== false)
            throw new Error('A manifest needs an application icon');
        return;
    }
    const icon: IconConfig = defineIcon(
        site.icon ?? {
            recipe: 'luztech-wordmark',
            text: site.name,
            variants: ['color']
        }
    );
    const data = await sourceData(icon, root, get, cache);
    const masters = new Map<IconVariant, Buffer>();
    async function master(variant: IconVariant) {
        if (!masters.has(variant)) {
            const markup = await paint(data, variant);
            emit(prefix + '/' + variant + '.svg', markup);
            masters.set(
                variant,
                await cached(['master', markup], () =>
                    sharp(markup, { density: 144 })
                        .resize(1024, 1024)
                        .png()
                        .toBuffer()
                )
            );
        }
        return masters.get(variant)!;
    }
    for (const v of new Set(icon.variants)) {
        const src = await master(v);
        for (const size of icon.sizes ?? [64, 128, 512])
            emit(
                prefix + '/' + size + 'x/' + pngFilename(v),
                await cached(['resize', src, size], () =>
                    sharp(src).resize(size).png().toBuffer()
                )
            );
    }
    if (site.manifest === false) return;
    const cfg = options(site.manifest);
    const primary = await master(cfg.icons?.variant ?? icon.variants[0]);
    const bg = site.theme?.background ?? '#ffffff';
    const icons = [];
    for (const size of new Set([192, 512, ...(cfg.icons?.sizes ?? [])])) {
        for (const maskable of cfg.icons?.maskable === false
            ? [false]
            : [false, true]) {
            const name =
                'icon-' + (maskable ? 'maskable-' : '') + size + '.png';
            const pad = maskable ? Math.ceil(size * 0.22) : 0;
            let img = sharp(primary).resize(size - 2 * pad);
            if (pad)
                img = img.flatten({ background: bg }).extend({
                    top: pad,
                    bottom: pad,
                    left: pad,
                    right: pad,
                    background: bg
                });
            emit(
                name,
                await cached(['install', primary, size, pad, bg], () =>
                    img.png().toBuffer()
                )
            );
            icons.push({
                src: './' + name,
                sizes: size + 'x' + size,
                type: 'image/png',
                purpose: maskable ? 'maskable' : 'any'
            });
        }
    }
    emit(
        'apple-touch-icon.png',
        await cached(['apple', primary, cfg.apple?.touchIcon ?? 180, bg], () =>
            sharp(primary)
                .resize(cfg.apple?.touchIcon ?? 180)
                .flatten({ background: bg })
                .png()
                .toBuffer()
        )
    );
    return icons;
}

export async function card(
    site: SiteConfig,
    root: string,
    title: string,
    width: number,
    height: number
) {
    const get = assets(site, root);
    const size = 78;
    const text = svg(
        '<text x="50%" y="54%" id="label" font-size="' +
            size +
            '" font-family="Space Grotesk" font-weight="700" text-anchor="middle" fill="white">' +
            escape(title) +
            '</text>',
        width,
        height
    );
    const layer = await outlined(
        text,
        await get('font'),
        root,
        options(site.assets).cache !== false,
        width * 0.9
    );
    const gradient = await get('background');
    return renderer(root, options(site.assets).cache !== false)(
        ['card', layer, gradient, width, height],
        () =>
            sharp(gradient)
                .resize(width, height)
                .modulate({ brightness: 0.6 })
                .composite([{ input: Buffer.from(layer) }])
                .png()
                .toBuffer()
    );
}
