import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    mkdtemp,
    mkdir,
    writeFile,
    readFile,
    rm,
    access,
    readdir,
    copyFile
} from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import {
    buildSite,
    assetMap,
    updateAssets,
    resolveI18n
} from '@luztech/ui-build';
import { website, application } from '@luztech/ui-build/presets';
import { luztech } from '@luztech/ui-build/vite';
import { build as plusBuild } from 'vite-plus';
import { createServer } from 'vite';
import sharp from 'sharp';

const basic = {
    name: 'Demo',
    origin: 'https://site.example',
    extends: website(),
    favicon: false,
    icon: false,
    openGraph: false,
    manifest: false
};
async function setup(t, head = '', file = 'index.html') {
    const root = await mkdtemp(join(tmpdir(), 'ui-regression-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const outDir = join(root, 'dist');
    const path = n => join(outDir, n);
    const write = async (n, data) => {
        await mkdir(dirname(path(n)), { recursive: true });
        await writeFile(path(n), data);
    };
    await write(
        file,
        '<!doctype html><html lang="en"><head>' +
            head +
            '</head><body>Example</body></html>'
    );
    return {
        root,
        outDir,
        path,
        write,
        read: (n = file) => readFile(path(n), 'utf8'),
        run: (site = {}, base = '/') =>
            buildSite({ ...basic, ...site }, { root, outDir, base })
    };
}

test('an additional route source cannot undo a site veto or discard metadata', async t => {
    const f = await setup(t);
    await f.run({
        routes: [{ path: '/', title: 'Preserved', indexing: false }],
        sitemap: {
            routes: async () => [
                {
                    path: '/index.html',
                    indexing: true,
                    lastModified: '2025-03-01'
                }
            ]
        }
    });
    assert.match(await f.read(), /noindex/);
    assert.match(await f.read(), /<title>Preserved/);
    await assert.rejects(access(f.path('sitemap-0.xml')));
});

test('application previews ignore document and route details, even in authored tags', async t => {
    const f = await setup(
        t,
        '<title>Internal</title><meta name="description" content="secret"><meta property="og:image" content="/secret.png"><meta property="og:article" content="internal"><meta name="twitter:label1" content="secret">',
        'tasks/42/index.html'
    );
    await f.run({
        extends: application(),
        title: 'Public',
        description: 'Shared',
        openGraph: { image: { source: '/public.png' } },
        routes: [{ path: '/tasks/42/', image: '/internal.jpg' }]
    });
    const output = await f.read();
    assert.match(output, /<title>Internal<\/title>/);
    const social = output
        .match(/<meta (?:property="og:|name="twitter:)[^>]+>/g)
        .join('');
    assert.doesNotMatch(social, /internal|secret|tasks|42/i);
    assert.match(social, /Public/);
    assert.match(social, /Shared/);
    assert.match(social, /public.png/);
});

test('aliases preserve canonical and are absent from sitemap, disabled i18n leaves lang alone', async t => {
    const f = await setup(
        t,
        '<link rel="canonical" href="../original/?utm_source=test#top">',
        'alias/index.html'
    );
    await f.write(
        'original/index.html',
        '<html><head></head><body></body></html>'
    );
    await f.run({ i18n: false });
    assert.match(await f.read(), /lang="en"/);
    assert.match(await f.read(), /href="https:\/\/site.example\/original\/"/);
    assert.doesNotMatch(await f.read('sitemap-0.xml'), /alias/);
    assert.doesNotMatch(await f.read('original/index.html'), /<html lang/);
    assert.equal(resolveI18n({ ...basic, i18n: false }), false);
    assert.equal(
        resolveI18n({ ...basic, i18n: { detectBrowserLanguage: false } })
            .detectBrowserLanguage,
        false
    );
});

test('page-relative OG uses actual file size, or authored metadata when remote', async t => {
    const f = await setup(
        t,
        '<meta property="og:image" content="./card.jpg"><meta property="og:image:width" content="1">',
        'posts/a/index.html'
    );
    await f.write(
        'posts/a/card.jpg',
        await sharp({
            create: { width: 800, height: 400, channels: 3, background: 'red' }
        })
            .jpeg()
            .toBuffer()
    );
    await f.write(
        'other/index.html',
        '<html><head><meta property="og:image" content="https://img.example/card.jpg"><meta property="og:image:width" content="720"><meta property="og:image:height" content="300"></head></html>'
    );
    await f.run({ openGraph: true }, '/docs/');
    assert.match(await f.read(), /\/docs\/posts\/a\/card.jpg/);
    assert.match(await f.read(), /image:width" content="800"/);
    assert.match(await f.read(), /image:height" content="400"/);
    assert.match(await f.read(), /image:type" content="image\/jpeg"/);
    assert.match(
        await f.read('other/index.html'),
        /image:width" content="720"/
    );
});

test('incremental builds are idempotent, retire owned files and preserve manual edits', async t => {
    const f = await setup(t);
    await f.run();
    const first = await f.read();
    await f.run();
    assert.equal(await f.read(), first);
    await f.run({ indexing: false, robots: false });
    for (const file of ['robots.txt', 'sitemap-index.xml', 'sitemap-0.xml'])
        await assert.rejects(access(f.path(file)));
    await f.run();
    assert.equal(await f.read(), first);
    await f.write('robots.txt', 'manual');
    await assert.rejects(f.run(), /collision/);
    await f.run({ robots: false });
    assert.equal(await f.read('robots.txt'), 'manual');
});

test('opaque artwork retains both colors in all three favicon outputs', async t => {
    const f = await setup(t);
    await sharp({
        create: { width: 64, height: 64, channels: 3, background: 'red' }
    })
        .composite([
            {
                input: Buffer.from(
                    '<svg width="64" height="64"><circle cx="32" cy="32" r="14" fill="blue"/></svg>'
                )
            }
        ])
        .png()
        .toFile(join(f.root, 'brand.png'));
    await f.run({ favicon: { icon: { source: 'brand.png' } } });
    for (const name of [
        'favicon.svg',
        'favicon-dark.svg',
        'favicon-32x32.png'
    ]) {
        const stats = await sharp(f.path(name)).stats();
        for (const channel of [0, 2])
            assert.ok(
                stats.channels[channel].max - stats.channels[channel].min > 200
            );
    }
});
test('white Wordmark outlines retain their color and wide labels fit with margins', async t => {
    const f = await setup(t);
    await mkdir(join(f.root, 'brand/icons'), { recursive: true });
    await mkdir(join(f.root, 'brand/fonts'), { recursive: true });
    for (const [src, out] of [
        ['icons/clean.svg', 'icons/clean.svg'],
        [
            'assets/fonts/SpaceGrotesk-VariableFont_wght.ttf',
            'fonts/SpaceGrotesk-VariableFont_wght.ttf'
        ]
    ])
        await copyFile(
            new URL('../../../' + src, import.meta.url),
            join(f.root, 'brand', out)
        );
    const site = {
        assets: { directory: 'brand' },
        icon: {
            recipe: 'luztech-wordmark',
            text: 'WWWWWWWWWW',
            variants: ['white'],
            sizes: [512]
        }
    };
    const warn = t.mock.method(console, 'warn', () => {});
    await f.run(site);
    const file = f.path('assets/brand/512x/white.png');
    const pixels = await sharp(file).ensureAlpha().raw().toBuffer();
    let count = 0;
    for (let y = 380; y < 512; y++)
        for (let x = 0; x < 512; x++) {
            const offset = 4 * (y * 512 + x);
            if (pixels[offset + 3] < 230) continue;
            assert.ok(x > 12 && x < 500, 'clipped glyph');
            assert.ok(pixels[offset] > 240, 'expected white text');
            count++;
        }
    assert.ok(count > 200);
    const cache = join(f.root, 'node_modules/.cache/ui-build/render');
    const entries = await readdir(cache);
    assert.ok(entries.length >= 4);
    await f.run(site);
    assert.equal(warn.mock.callCount(), 2);
    assert.deepEqual(await readdir(cache), entries);
});

test('requested catalog variants map to local content-addressed URLs and work offline', async t => {
    const f = await setup(t);
    const site = {
        ...basic,
        assets: {
            catalog: 'https://brand.example/icons.json',
            icons: {
                console: {
                    catalog: 'console',
                    variants: ['color-inverted'],
                    sizes: [64]
                }
            }
        }
    };
    const png = await sharp({
        create: { width: 64, height: 64, channels: 3, background: 'red' }
    })
        .png()
        .toBuffer();
    const mock = t.mock.method(globalThis, 'fetch', async url => {
        if (url.pathname === '/icons.json')
            return Response.json({
                icons: {
                    console: {
                        png: { '64x': { inverted: { color: '/example.png' } } }
                    }
                }
            });
        assert.equal(url.pathname, '/example.png');
        return new Response(png, {
            headers: { 'content-type': 'image/png', etag: 'v1' }
        });
    });
    await updateAssets(site, f.root);
    assert.equal(mock.mock.callCount(), 2);
    mock.mock.mockImplementation(() => {
        throw Error('offline');
    });
    const lock = JSON.parse(
        await readFile(join(f.root, 'assets.lock.json'), 'utf8')
    );
    const entry = Object.values(lock)[0];
    assert.equal(entry.width, 64);
    assert.equal(entry.mime, 'image/png');
    assert.equal(entry.revision, 'v1');
    assert.ok(entry.license && entry.destination);
    const map = await assetMap(site, f.root, '/base/');
    const url = map.icons.console['color-inverted'][64];
    assert.ok(url.includes(entry.sha256.slice(0, 16)));
    await f.run(site, '/base/');
    assert.deepEqual(await readFile(f.path(url.slice(6))), png);
});

test('Vite+ produces real static output with the same plugin', async t => {
    const f = await setup(t);
    await plusBuild({
        root: f.outDir,
        configFile: false,
        logLevel: 'silent',
        plugins: [luztech(basic)]
    });
    assert.match(await f.read('dist/index.html'), /rel="canonical"/);
    assert.match(await f.read('dist/robots.txt'), /Sitemap:/);
});

test('Vite dev serves metadata and generated assets without writing production files', async t => {
    const f = await setup(t);
    const server = await createServer({
        root: f.outDir,
        configFile: false,
        logLevel: 'silent',
        optimizeDeps: { noDiscovery: true },
        server: { watch: null, hmr: false, host: '127.0.0.1', port: 0 },
        plugins: [luztech(basic)]
    });
    try {
        await server.listen();
        const url = 'http://127.0.0.1:' + server.httpServer.address().port;
        assert.match(await (await fetch(url)).text(), /rel="canonical"/);
        assert.match(
            await (await fetch(url + '/robots.txt')).text(),
            /Sitemap:/
        );
        await assert.rejects(access(f.path('robots.txt')));
    } finally {
        await server.close();
    }
});
