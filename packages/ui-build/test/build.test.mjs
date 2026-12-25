import test from 'node:test';
import assert from 'node:assert/strict';
import {
    copyFile,
    mkdtemp,
    writeFile,
    mkdir,
    readFile,
    rm
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import {
    buildSite,
    defineSite,
    updateAssets,
    faviconPlan
} from '@luztech-development/ui-build';
import { website, application } from '@luztech-development/ui-build/presets';
import { luztech } from '@luztech-development/ui-build/vite';
import sharp from 'sharp';

const plain = {
    extends: website(),
    name: 'Test',
    origin: 'https://demo.example',
    icon: false,
    manifest: false,
    favicon: false,
    openGraph: false
};
const html =
    '<html><head><meta charset="UTF-8"><title>A &amp; B</title></head><body><main>BODY</main></body></html>';
async function fixture(t, files = { 'index.html': html }) {
    const root = await mkdtemp(join(tmpdir(), 'ui-build-test-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    for (const [file, text] of Object.entries(files)) {
        await mkdir(join(root, file, '..'), { recursive: true });
        await writeFile(join(root, file), text);
    }
    return {
        root,
        outDir: root,
        read: file => readFile(join(root, file), 'utf8')
    };
}

test('localized static routes, escaped metadata, noindex, exclusions and custom robots', async t => {
    const f = await fixture(t, {
        'pt-br/sobre/index.html': html,
        'en-us/about/index.html': html,
        'pt-br/preview/a/index.html': html,
        'draft/index.html': html.replace(
            '<title>',
            '<meta name="robots" content="noindex"><title>'
        ),
        '404.html': html
    });
    await buildSite(
        {
            ...plain,
            sitemap: {
                exclude: ['/preview/**'],
                lastModified: 'content',
                routes: async () => [
                    {
                        path: '/en-us/about/',
                        translationKey: 'about',
                        lastModified: '2026-01-01'
                    },
                    { path: '/pt-br/sobre/', translationKey: 'about' }
                ]
            },
            robots: { rules: [{ userAgent: '*', disallow: ['/preview/'] }] },
            author: '"><script>'
        },
        { ...f, base: '/docs/' }
    );
    const xml = await f.read('sitemap-0.xml');
    assert.equal(xml.match(/<loc>/g).length, 2);
    assert.equal(xml.match(/xhtml:link/g).length, 4);
    assert.match(xml, /2026-01-01/);
    assert.doesNotMatch(xml, /404|draft|preview/);
    const out = await f.read('en-us/about/index.html');
    assert.match(out, /lang="en-US"/);
    assert.match(out, /https:\/\/demo.example\/docs\/pt-br\/sobre\//);
    assert.match(out, /&quot;&gt;&lt;script&gt;/);
    assert.match(out, /<title>A &amp; B<\/title>/);
    assert.match(out, /<main>BODY<\/main>/);
    assert.match(
        await f.read('robots.txt'),
        /Disallow: \/preview\/\n\nSitemap: https:\/\/demo.example\/docs\/sitemap-index.xml/
    );
});

test('real Vite HTML build applies application policy and preserves the body', async t => {
    const { root, read } = await fixture(t);
    await build({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [luztech({ ...plain, extends: application() })]
    });
    const out = await read('dist/index.html');
    assert.match(out, /noindex,nofollow/);
    assert.match(out, /<main>BODY<\/main>/);
    assert.doesNotMatch(out, /sitemap|webmanifest|favicon/);
    assert.equal(await read('dist/robots.txt'), 'User-agent: *\nAllow: /\n');
});

test('empty and disabled sitemaps leave no references', async t => {
    for (const settings of [
        { sitemap: false },
        { indexing: false },
        { sitemap: { exclude: ['/'] } }
    ]) {
        const f = await fixture(t);
        await buildSite({ ...plain, ...settings }, f);
        assert.doesNotMatch(await f.read('index.html'), /sitemap/);
        assert.doesNotMatch(await f.read('robots.txt'), /Sitemap/);
    }
});
test('existing robots file is protected', async t => {
    const f = await fixture(t, { 'robots.txt': 'custom' });
    await assert.rejects(() => buildSite(plain, f), /collision/);
    assert.equal(await f.read('robots.txt'), 'custom');
});
test('adaptive Clean can be overridden independently', () => {
    assert.deepEqual(faviconPlan(true), faviconPlan());
    assert.equal(faviconPlan()[0].icon.catalog, 'clean');
    assert.equal(faviconPlan({ dark: 'color-inverted' })[1].variant, 'black');
    assert.equal(
        faviconPlan({ dark: 'color-inverted' })[2].variant,
        'color-inverted'
    );
    assert.deepEqual(faviconPlan(false), []);
});
test('the lock is updated explicitly, works offline and rejects modified bytes', async t => {
    const f = await fixture(t, { 'a/index.html': html });
    const site = {
        ...plain,
        assets: { catalog: 'https://brand.example/icons.json' },
        favicon: true
    };
    const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle fill="currentColor" cx="16" cy="16" r="12"/></svg>';
    const catalog = {
        icons: { clean: { svg: '/clean.svg' }, name: { svg: '/name.svg' } }
    };
    const mock = t.mock.method(globalThis, 'fetch', async url => {
        const name = url.pathname.split('.').pop();
        return new Response(name === 'json' ? JSON.stringify(catalog) : svg, {
            headers: {
                'Content-Type': {
                    json: 'application/json',
                    svg: 'image/svg+xml',
                    png: 'image/png',
                    ttf: 'font/ttf'
                }[name]
            }
        });
    });
    await updateAssets(site, f.root);
    mock.mock.mockImplementation(() => {
        throw Error('unexpected network');
    });
    await buildSite(site, { root: f.root, outDir: join(f.root, 'a') });
    assert.match(await f.read('a/favicon-dark.svg'), /white/);
    const lock = JSON.parse(await f.read('assets.lock.json'));
    await writeFile(
        join(f.root, 'node_modules/.cache/ui-build', lock.clean.sha256),
        'changed'
    );
    await mkdir(join(f.root, 'b'));
    await assert.rejects(
        () => buildSite(site, { root: f.root, outDir: join(f.root, 'b') }),
        /Integrity mismatch/
    );
});
test('local icon emits correctly sized manifest assets with safe scope', async t => {
    const f = await fixture(t, {
        'index.html': html,
        'icon.svg':
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle fill="currentColor" cx="32" cy="32" r="28"/></svg>'
    });
    await buildSite(
        {
            ...plain,
            manifest: true,
            icon: {
                source: 'icon.svg',
                variants: ['white', 'black-inverted'],
                sizes: [32]
            }
        },
        { ...f, base: '/app/' }
    );
    const manifest = JSON.parse(await f.read('site.webmanifest'));
    assert.equal(manifest.scope, '/app/');
    assert.equal(manifest.icons.length, 4);
    const image = await sharp(join(f.root, 'icon-maskable-512.png')).metadata();
    assert.equal(image.width, 512);
    assert.equal(image.hasAlpha, false);
});
test('invalid origin and ambiguous default locale fail early', () => {
    assert.throws(() =>
        defineSite({ ...plain, origin: 'https://demo.example/sub' })
    );
    assert.throws(() =>
        defineSite({
            ...plain,
            i18n: { locales: ['en-US'], defaultLocale: 'pt-BR' }
        })
    );
});

test('Wordmark warning is explicit and is independent of the selected label', t => {
    const warning = t.mock.method(console, 'warn', () => {});
    faviconPlan(true);
    faviconPlan({ icon: { catalog: 'name' } });
    assert.equal(warning.mock.callCount(), 0);
    faviconPlan({ icon: { recipe: 'luztech-wordmark', text: 'LuzTech' } });
    assert.equal(warning.mock.callCount(), 1);
    assert.match(
        warning.mock.calls[0].arguments[0],
        /explicit written approval from LuzTech/
    );
});
test('generated localized cards and Wordmarks work without changing the site catalog', async t => {
    const f = await fixture(t, {
        'en-us/index.html': html,
        'pt-br/index.html': html.replace('A &amp; B', 'Exemplo')
    });
    const warning = t.mock.method(console, 'warn', () => {});
    const directory = new URL('../../../public/', import.meta.url);
    const site = {
        extends: website(),
        origin: 'https://demo.example',
        name: 'Example',
        assets: { directory: 'brand' },
        favicon: false
    };
    // The fixture uses the source Clean SVG, so tests run before catalog generation.
    await mkdir(join(f.root, 'brand/icons'), { recursive: true });
    await mkdir(join(f.root, 'brand/fonts'), { recursive: true });
    await copyFile(
        new URL('../icons/clean.svg', directory),
        join(f.root, 'brand/icons/clean.svg')
    );
    for (const name of [
        'background.png',
        'fonts/SpaceGrotesk-VariableFont_wght.ttf'
    ])
        await copyFile(new URL(name, directory), join(f.root, 'brand', name));
    const outputs = await buildSite(site, f);
    assert.equal(warning.mock.callCount(), 1);
    const cards = outputs.filter(f => f.startsWith('og/'));
    assert.equal(cards.length, 2);
    const img = await sharp(join(f.root, cards[0])).metadata();
    assert.deepEqual([img.width, img.height], [1200, 630]);
    assert.doesNotMatch(await f.read('assets/brand/color.svg'), /<text\b/);
});
