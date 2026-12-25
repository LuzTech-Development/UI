import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import sharp from 'sharp';
import { defaults } from './defaults.js';
import type { IconVariant } from './icons.js';
import type { Emit } from './images.js';
import { options, type SiteConfig } from './site.js';

const paths = {
    clean: 'icons/clean.svg',
    name: 'icons/name.svg',
    background: 'background.png',
    font: 'fonts/SpaceGrotesk-VariableFont_wght.ttf'
};
type Key = keyof typeof paths | `icons/${string}.png`;
const official = 'https://ui.luztech.dev.br/icons.json';
type Catalog = {
    revision?: string;
    icons: Record<
        string,
        {
            svg: string;
            png: Record<
                string,
                Record<string, string> & { inverted: Record<string, string> }
            >;
        }
    >;
};
function requested(site: SiteConfig) {
    const requests = new Map<Key, string>();
    const icon =
        site.icon === undefined ? { recipe: 'luztech-wordmark' } : site.icon;
    const fav =
        site.favicon === false
            ? false
            : typeof site.favicon === 'object'
              ? (site.favicon.icon ?? { catalog: 'clean' as const })
              : { catalog: 'clean' as const };
    for (const source of [icon, fav]) {
        if (typeof source !== 'object') continue;
        if ('catalog' in source && source.catalog)
            requests.set(source.catalog, paths[source.catalog]);
        if ('recipe' in source && source.recipe) {
            requests.set('clean', paths.clean);
            requests.set('font', paths.font);
        }
    }
    const theme = typeof site.favicon === 'object' ? site.favicon : {};
    if (
        (site.manifest !== false &&
            options(site.manifest).icons?.variant?.startsWith('color')) ||
        (icon &&
            (!('variants' in icon) ||
                icon.variants.some(v => v.startsWith('color')))) ||
        [theme.light, theme.dark].some(v => v?.startsWith('color'))
    )
        requests.set('background', paths.background);
    if (site.openGraph !== false && !options(site.openGraph).image?.source) {
        requests.set('font', paths.font);
        requests.set('background', paths.background);
    }
    for (const item of selected(site)) requests.set(item.key, item.key);
    return requests;
}
function* selected(site: SiteConfig) {
    for (const [alias, spec] of Object.entries(
        options(site.assets).icons ?? {}
    )) {
        for (const value of [alias, spec.catalog])
            if (
                !/^[a-zA-Z0-9_-]+$/.test(value) ||
                ['__proto__', 'constructor', 'prototype'].includes(value)
            )
                throw Error('Invalid icon identifier');
        for (const variant of new Set(spec.variants))
            for (const size of new Set(spec.sizes)) {
                const [color, inverted] = variant.split('-');
                const key: Key = `icons/${spec.catalog}/${size}x/${inverted ? 'inverted/' : ''}${color}.png`;
                yield {
                    alias,
                    variant,
                    size,
                    color,
                    inverted,
                    key,
                    catalog: spec.catalog
                };
            }
    }
}

type Lock = Partial<
    Record<
        Key,
        {
            url: string;
            sha256: string;
            mime?: string;
            width?: number;
            height?: number;
            license?: string;
            destination?: string;
            revision?: string;
        }
    >
>;
export const hash = (data: Buffer | string) =>
    createHash('sha256').update(data).digest('hex');
const catalog = (site: SiteConfig) =>
    new URL(options(site.assets).catalog ?? official);
async function download(url: URL, origin: string, mime: string) {
    if (
        url.protocol !== 'https:' ||
        url.origin !== origin ||
        url.username ||
        url.password
    )
        throw new Error('Invalid brand asset URL');
    const response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(15000)
    });
    const type = response.headers.get('content-type')?.split(';')[0];
    if (
        !response.ok ||
        !type ||
        !mime.split('|').includes(type) ||
        !response.body
    )
        throw new Error('Unexpected response for ' + url);
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response.body) {
        bytes += chunk.length;
        if (bytes > 8 * 1024 * 1024) throw new Error('Brand asset too large');
        chunks.push(Buffer.from(chunk));
    }
    return {
        data: Buffer.concat(chunks),
        type,
        revision: response.headers.get('etag') ?? undefined
    };
}
const mime = (key: Key) =>
    key === 'font'
        ? 'font/ttf|application/octet-stream|application/x-font-ttf'
        : key === 'background' || key.endsWith('.png')
          ? 'image/png'
          : 'image/svg+xml';
const cacheFile = (root: string, digest: string) =>
    join(root, 'node_modules/.cache/ui-build', digest);
async function cache(root: string, data: Buffer) {
    const file = cacheFile(root, hash(data));
    await mkdir(resolve(file, '..'), { recursive: true });
    await writeFile(file, data);
}
// Explicit update only. A normal build must never trust a new remote digest.
export async function updateAssets(site: SiteConfig, root = process.cwd()) {
    const url = catalog(site);
    const index: Catalog = JSON.parse(
        (await download(url, url.origin, 'application/json')).data.toString()
    );
    const requestedPaths = requested(site);
    for (const item of selected(site)) {
        const entry = index.icons[item.catalog]?.png?.[item.size + 'x'];
        const path = item.inverted
            ? entry?.inverted?.[item.color]
            : entry?.[item.color];
        if (!path) throw Error('Unavailable catalog variant: ' + item.key);
        requestedPaths.set(item.key, path);
    }
    const lock: Lock = {};
    for (const [key, path] of requestedPaths) {
        const src = new URL(
            key === 'clean' || key === 'name' ? index.icons[key].svg : path,
            url
        );
        const { data, type, revision } = await download(
            src,
            url.origin,
            mime(key)
        );
        const meta = key === 'font' ? undefined : await sharp(data).metadata();
        if (
            meta &&
            'image/' + (meta.format === 'svg' ? 'svg+xml' : meta.format) !==
                type
        )
            throw Error('Invalid asset format: ' + key);
        const expected = key.match(/\/(\d+)x\//)?.[1];
        if (
            expected &&
            (Number(expected) !== meta?.width ||
                Number(expected) !== meta.height)
        )
            throw Error('Wrong catalog dimensions for ' + key);
        const sha256 = hash(data);
        lock[key] = {
            url: src.href,
            sha256,
            mime: type,
            width: meta?.width,
            height: meta?.height,
            license:
                key === 'font' && url.href === official
                    ? 'OFL-1.1'
                    : url.href === official
                      ? 'https://github.com/LuzTech-Development/UI/blob/main/TRADEMARKS.md'
                      : 'See source catalog',
            destination: 'node_modules/.cache/ui-build/' + sha256,
            revision: index.revision ?? revision
        };
        await cache(root, data);
    }
    await writeFile(
        resolve(root, options(site.assets).lock ?? 'assets.lock.json'),
        JSON.stringify(lock, null, 2) + '\n'
    );
}

export function assets(site: SiteConfig, root: string) {
    const opts = options(site.assets);
    const memo = new Map<Key, Promise<Buffer>>();
    async function load(key: Key): Promise<Buffer> {
        if (opts.directory)
            return readFile(
                resolve(
                    root,
                    opts.directory,
                    key.startsWith('icons/')
                        ? key
                        : paths[key as keyof typeof paths]
                )
            );
        if (site.assets === false || opts.vendor === false)
            throw new Error(
                'Provide a local assets.directory or disable brand-dependent outputs'
            );
        const lockPath = resolve(root, opts.lock ?? 'assets.lock.json');
        const lock: Lock = JSON.parse(
            await readFile(lockPath, 'utf8').catch(
                (error: NodeJS.ErrnoException) => {
                    if (
                        error.code === 'ENOENT' &&
                        !opts.lock &&
                        catalog(site).href === official
                    )
                        return JSON.stringify(defaults);
                    if (error.code !== 'ENOENT') throw error;
                    throw new Error(
                        'Missing ' +
                            lockPath +
                            '. Run updateAssets(site) and review the lock first.'
                    );
                }
            )
        );
        const entry = lock[key];
        if (!entry || !/^[a-f0-9]{64}$/.test(entry.sha256))
            throw new Error(
                'Missing or invalid asset lock for ' +
                    key +
                    '. Run ui-build assets:update'
            );
        const hit =
            opts.cache !== false
                ? await readFile(cacheFile(root, entry.sha256)).catch(
                      () => null
                  )
                : null;
        const data =
            hit ??
            (
                await download(
                    new URL(entry.url),
                    catalog(site).origin,
                    mime(key)
                )
            ).data;
        if (hash(data) !== entry.sha256)
            throw new Error('Integrity mismatch: ' + key);
        if (!hit && opts.cache !== false) await cache(root, data);
        return data;
    }
    return (key: Key) => {
        if (!memo.has(key)) memo.set(key, load(key));
        return memo.get(key)!;
    };
}

type Specs<T> = T extends { assets: { icons: infer I } } ? I : {};
export type AssetMap<T extends SiteConfig> = {
    icons: {
        [K in keyof Specs<T>]: Specs<T>[K] extends {
            variants: readonly (infer V extends IconVariant)[];
            sizes: readonly (infer S extends number)[];
        }
            ? Record<V, Record<S, string>>
            : never;
    };
};

export async function vendor<T extends SiteConfig>(
    site: T,
    root: string,
    base: string,
    emit: Emit
) {
    const icons: Record<
        string,
        Record<string, Record<number, string>>
    > = Object.create(null);
    const get = assets(site, root);
    const prefix = (options(site.assets).output ?? 'assets/brand').replace(
        /^\/+|\/+$/g,
        ''
    );
    const files = new Set<string>();
    for (const { alias, key, variant, size, catalog } of selected(site)) {
        const data = await get(key);
        const name =
            prefix +
            '/' +
            catalog +
            '-' +
            variant +
            '-' +
            size +
            '.' +
            hash(data).slice(0, 16) +
            '.png';
        if (!files.has(name)) emit(name, data);
        files.add(name);
        const group = (icons[alias] ??= Object.create(null));
        const sizes = (group[variant] ??= {});
        sizes[size] = base + name;
    }
    return { icons } as AssetMap<T>;
}

export function assetMap<T extends SiteConfig>(
    site: T,
    root = process.cwd(),
    base = '/'
) {
    return vendor(site, root, base.replace(/\/*$/, '/'), () => {});
}
