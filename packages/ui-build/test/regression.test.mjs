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
} from '@luztech-development/ui-build';
import { website, application } from '@luztech-development/ui-build/presets';
import { luztech } from '@luztech-development/ui-build/vite';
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

test('application discovery is limited to locale roots and explicit public entries', async t => {
    const f = await setup(t);
    for (const lang of ['en-us', 'pt-br'])
        for (const path of ['', 'account/42/', 'help/']) {
            await f.write(
                lang + '/' + path + 'index.html',
                '<html><head><link rel="canonical" href="./"><link rel="alternate" hreflang="en-US" href="/old/"></head></html>'
            );
        }
    await f.run({
        extends: application(),
        indexing: true,
        sitemap: true,
        routes: ['en-us', 'pt-br'].map(l => ({
            path: '/' + l + '/help/',
            public: true
        }))
    });
    for (const path of [
        'index.html',
        'en-us/index.html',
        'en-us/help/index.html'
    ])
        assert.match(await f.read(path), /rel="canonical"/);
    const privatePage = await f.read('en-us/account/42/index.html');
    assert.doesNotMatch(privatePage, /canonical|hreflang/);
    assert.match(privatePage, /noindex/);
    assert.doesNotMatch(await f.read('sitemap-0.xml'), /account/);
});
test('a sitemap provider cannot make a private entry public', async t => {
    const f = await setup(t);
    await f.run({
        routes: [{ path: '/', public: false }],
        sitemap: {
            routes: async () => [
                { path: '/', public: true },
                { path: '/info/' }
            ]
        }
    });
    assert.doesNotMatch(await f.read(), /canonical/);
    assert.match(await f.read(), /noindex/);
    assert.equal((await f.read('sitemap-0.xml')).match(/<loc>/g).length, 1);
});
test('stale hreflang disappears without removing feed links', async t => {
    const f = await setup(
        t,
        '<link rel="alternate" hreflang="pt-BR" href="/pt-br/"><link rel="alternate" type="application/rss+xml" href="/feed">',
        'en-us/index.html'
    );
    await f.run({ routes: [{ path: '/pt-br/', indexing: false }] });
    assert.doesNotMatch(await f.read(), /hreflang/);
    assert.match(await f.read(), /rss\+xml/);
});
test('single-language metadata and install icons respect the host and independent install variant', async t => {
    const f = await setup(t);
    await f.write(
        'mark.svg',
        '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="256" r="120" fill="currentColor"/></svg>'
    );
    const cfg = {
        i18n: false,
        title: { 'pt-BR': 'Teste', 'en-US': 'English' },
        openGraph: {
            image: { source: { 'en-US': '/en.png', 'pt-BR': '/pt.png' } }
        },
        icon: { source: 'dist/mark.svg', variants: ['black'] },
        manifest: { icons: { variant: 'white' } },
        theme: { background: '#0a0d10' }
    };
    await f.run(cfg);
    const html = await f.read();
    assert.match(html, /<title>English/);
    assert.match(html, /og:locale" content="en_US"/);
    assert.match(html, /en.png/);
    assert.match(html, /theme-color" content="#131b24"/);
    assert.equal(JSON.parse(await f.read('site.webmanifest')).lang, 'en-US');
    for (const file of ['apple-touch-icon.png', 'icon-maskable-512.png']) {
        const stats = await sharp(f.path(file)).stats();
        assert.ok(stats.channels[0].max > 245 && stats.channels[0].min < 20);
    }
    await f.write('index.html', '<html><head></head></html>');
    await f.run({ ...cfg, locale: 'en-US' });
    assert.match(await f.read(), /<title>English/);
});
test('transparent padding does not hide fixed white or black favicon artwork', async t => {
    const f = await setup(t);
    for (const fill of ['#fff', '#000']) {
        await f.write(
            'symbol.svg',
            '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="256" r="100" fill="' +
                fill +
                '"/></svg>'
        );
        await f.run({ favicon: { icon: { source: 'dist/symbol.svg' } } });
        for (const file of [
            'favicon.svg',
            'favicon-dark.svg',
            'favicon-32x32.png'
        ]) {
            const { min, max } = (await sharp(f.path(file)).stats())
                .channels[0];
            assert.ok(max - min > 200, file);
        }
    }
});
test('preset veto and empty sitemap provide diagnostics', async t => {
    const f = await setup(t);
    const warn = t.mock.method(console, 'warn', () => {});
    await f.run({ extends: application(), sitemap: true });
    await f.run({ sitemap: { exclude: ['/'] } });
    assert.match(warn.mock.calls[0].arguments[0], /indexing is disabled/);
    assert.match(warn.mock.calls[1].arguments[0], /No eligible URLs/);
});
test('custom catalog fonts do not inherit the official font license', async t => {
    const f = await setup(t);
    const bg = await sharp({
        create: { width: 10, height: 10, channels: 3, background: 'red' }
    })
        .png()
        .toBuffer();
    t.mock.method(globalThis, 'fetch', async url =>
        url.pathname.endsWith('.json')
            ? Response.json({ icons: {} })
            : url.pathname.endsWith('.ttf')
              ? new Response('fixture', {
                    headers: { 'content-type': 'font/ttf' }
                })
              : new Response(bg, { headers: { 'content-type': 'image/png' } })
    );
    await updateAssets(
        {
            ...basic,
            openGraph: true,
            assets: { catalog: 'https://custom.example/icons.json' }
        },
        f.root
    );
    assert.equal(
        JSON.parse(await readFile(join(f.root, 'assets.lock.json'), 'utf8'))
            .font.license,
        'See source catalog'
    );
});
test('Vite+ resolves virtual catalog URLs under a deployment prefix', async t => {
    const f = await setup(t);
    await f.write(
        'index.html',
        '<html><head></head><body><script type="module">import assets from "virtual:luztech-assets";document.body.dataset.icon=assets.icons.console.color[64]</script></body></html>'
    );
    const png = await sharp({
        create: { width: 64, height: 64, channels: 3, background: 'blue' }
    })
        .png()
        .toBuffer();
    await f.write('brand/icons/console/64x/color.png', png);
    await plusBuild({
        root: f.outDir,
        base: '/demo/',
        configFile: false,
        logLevel: 'silent',
        plugins: [
            luztech({
                ...basic,
                assets: {
                    directory: 'brand',
                    icons: {
                        console: {
                            catalog: 'console',
                            variants: ['color'],
                            sizes: [64]
                        }
                    }
                }
            })
        ]
    });
    const [name] = await readdir(f.path('dist/assets/brand'));
    const js = (await readdir(f.path('dist/assets'))).find(x =>
        x.endsWith('.js')
    );
    assert.ok(
        (await f.read('dist/assets/' + js)).includes(
            '/demo/assets/brand/' + name
        )
    );
    assert.deepEqual(await readFile(f.path('dist/assets/brand/' + name)), png);
});
test('Vite dev keeps noindex across navigation and evicts obsolete shards', async t => {
    const f = await setup(t);
    for (const path of ['draft', 'other'])
        await f.write(
            path + '/index.html',
            '<html><head><meta name="robots" content="noindex"></head></html>'
        );
    const server = await createServer({
        root: f.outDir,
        configFile: false,
        logLevel: 'silent',
        optimizeDeps: { noDiscovery: true },
        server: { watch: null, hmr: false, host: '127.0.0.1', port: 0 },
        plugins: [
            luztech({
                ...basic,
                routes: [{ path: '/draft/' }, { path: '/other/' }]
            })
        ]
    });
    try {
        await server.listen();
        const get = p =>
            fetch(
                'http://127.0.0.1:' + server.httpServer.address().port + '/' + p
            );
        await (await get('draft/')).text();
        assert.doesNotMatch(await (await get('sitemap-0.xml')).text(), /draft/);
        await (await get('other/')).text();
        assert.doesNotMatch(await (await get('robots.txt')).text(), /Sitemap/);
        assert.doesNotMatch(
            await (await get('sitemap-0.xml')).text(),
            /<urlset/
        );
        await f.write('other/index.html', '<html><head></head></html>');
        await (await get('other/')).text();
        const xml = await (await get('sitemap-0.xml')).text();
        assert.match(xml, /other/);
        assert.doesNotMatch(xml, /draft/);
    } finally {
        await server.close();
    }
});

test('page article metadata survives website processing without entering application previews', async t => {
    const f = await setup(t, '<meta property="og:type" content="article">');
    const openGraph = { image: { source: '/card.png' } };
    await f.run({ openGraph });
    assert.match(await f.read(), /property="og:type" content="article"/);
    await f.run({ openGraph, extends: application() });
    assert.match(await f.read(), /property="og:type" content="website"/);
});

test('social opt-out removes earlier Astro and authored tags without losing ordinary metadata', async t => {
    for (const preset of [website(), application()]) {
        const f = await setup(
            t,
            '<title>Case</title><meta name="description" content="Ordinary"><meta property="og:title" content="Secret"><meta name="twitter:image" content="/private.png"><meta property="OG:IMAGE:ALT" content="Secret"><meta name="Twitter:card" content="summary">'
        );
        await f.run({ extends: preset, openGraph: false });
        const html = await f.read();
        assert.doesNotMatch(html, /og:|twitter:|private.png|Secret/i);
        assert.match(html, /<title>Case<\/title>/);
        assert.match(html, /name="description" content="Ordinary"/);
    }
});
