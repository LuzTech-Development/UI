// Run after the catalog has been generated. Use the programmatic server so
// this check cannot stop a developer's separate CLI server.
import { dev } from 'astro';
import assert from 'node:assert/strict';
const server = await dev({
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'error'
});
try {
    const origin = 'http://127.0.0.1:' + server.address.port;
    for (const [path, pattern] of [
        ['/pt-br/', /property="og:locale" content="pt_BR"/],
        ['/en-us/', /prefers-color-scheme: dark/],
        ['/site.webmanifest', /standalone/],
        ['/favicon-dark.svg', /white/],
        ['/robots.txt', /Sitemap:/],
        ['/sitemap-0.xml', /pt-br\/icons\//]
    ]) {
        const res = await fetch(origin + path);
        assert.equal(res.status, 200, path);
        assert.match(await res.text(), pattern, path);
    }
    console.log('Verified Astro dev metadata, assets and discovery files');
} finally {
    await server.stop();
}
