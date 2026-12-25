// Run after pnpm build. No server, credentials or network required.
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import site from '../site.config.mjs';
const root = 'dist';
const read = file => readFile(join(root, file), 'utf8');
const origin = site.origin;
const all = await readdir(root, { recursive: true });
const pages = all.filter(f => f.endsWith('.html'));
assert.ok(!pages.some(p => p.includes('components/')));
assert.ok(!all.some(p => /ProjectDemo|(?:Tabs|Select|Modal)\.astro_/.test(p)));
const index = await read('sitemap-index.xml');
const xml = await read('sitemap-0.xml');
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(pages.length, 12);
assert.equal(new Set(urls).size, 10);
assert.equal(urls.length, 10);
assert.ok(index.includes(origin + '/sitemap-0.xml'));
assert.ok(
    (await read('robots.txt')).includes(
        'Sitemap: ' + origin + '/sitemap-index.xml'
    )
);
for (const file of pages) {
    const html = await read(file);
    const head = html.split('</head>')[0];
    for (const tag of [
        '<title>',
        'name="robots"',
        'name="description"',
        'rel="manifest"',
        'rel="apple-touch-icon"',
        'prefers-color-scheme: light',
        'prefers-color-scheme: dark',
        'rel="sitemap"'
    ]) {
        assert.equal(head.split(tag).length, 2, file + ' ' + tag);
    }
    if (file === 'index.html' || file === '404.html') {
        assert.match(head, /content="noindex/);
        assert.ok(
            !urls.includes(origin + (file === 'index.html' ? '/' : '/404.html'))
        );
        continue;
    }
    const url = origin + '/' + file.replace(/index\.html$/, '');
    const en = file.startsWith('en-us/');
    const other = en
        ? url.replace('/en-us/', '/pt-br/')
        : url.replace('/pt-br/', '/en-us/');
    const shard = xml
        .split('<url>')
        .find(item => item.startsWith('<loc>' + url + '</loc>'));
    assert.ok(shard?.includes('href="' + other + '"'));
    assert.ok(shard.includes('href="' + url + '"'));
    assert.ok(head.includes('rel="canonical" href="' + url + '"'));
    assert.ok(head.includes('rel="alternate" href="' + other + '"'));
    assert.ok(
        head.includes(
            'property="og:image" content="' +
                origin +
                '/og-image-' +
                (en ? 'en' : 'pt') +
                '.png"'
        )
    );
    assert.ok(
        head.includes('name="twitter:card" content="summary_large_image"')
    );
    assert.equal(head.split('application/ld+json').length, 3);
}
const manifest = JSON.parse(await read('site.webmanifest'));
assert.equal(manifest.icons.length, 4);
for (const [file, size] of [
    ['apple-touch-icon.png', 180],
    ['favicon-32x32.png', 32],
    ...manifest.icons.map(i => [i.src, parseInt(i.sizes)])
]) {
    const data = await readFile(join(root, file));
    assert.equal(data.toString('ascii', 1, 4), 'PNG');
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
}
assert.match(await read('favicon.svg'), /stroke="black"/);
assert.match(await read('favicon-dark.svg'), /stroke="white"/);
const catalog = JSON.parse(await read('icons.json'));
const assets = JSON.stringify(catalog.icons).match(
    /\/icons\/[^"]+\.(png|svg)/g
);
for (const path of [
    ...assets,
    'luztech-icons.zip',
    'llms.txt',
    'llms-full.txt',
    'og-image-en.png',
    'og-image-pt.png'
]) {
    assert.ok((await stat(join(root, path))).size > 0, path);
}
console.log(
    'Verified',
    pages.length,
    'pages,',
    urls.length,
    'sitemap URLs,',
    assets.length,
    'catalog files and install icons.'
);
