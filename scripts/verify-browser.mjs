import { chromium } from 'playwright';
import { preview } from 'astro';
import assert from 'node:assert/strict';
const server = await preview({
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'error'
});
try {
    const requests = [];
    server.server.on('request', req => {
        if (req.url.startsWith('/favicon')) requests.push(req.url);
    });
    const browser = await chromium.launch({ channel: 'chromium' });
    try {
        const page = await browser.newPage({ colorScheme: 'light' });
        await page.route('**/*', route =>
            new URL(route.request().url()).hostname === '127.0.0.1'
                ? route.continue()
                : route.abort()
        );
        const url = 'http://127.0.0.1:' + server.port + '/en-us/';
        for (const colorScheme of ['light', 'dark', 'light']) {
            requests.length = 0;
            await page.emulateMedia({ colorScheme });
            if (page.url() === 'about:blank')
                await page.goto(url, { waitUntil: 'domcontentloaded' });
            const expected =
                colorScheme === 'dark' ? '/favicon-dark.svg' : '/favicon.svg';
            // Observe the browser's own tab-icon request before decoding pixels.
            for (
                let attempt = 0;
                attempt < 100 && !requests.includes(expected);
                attempt++
            )
                await new Promise(resolve => setTimeout(resolve, 50));
            assert.ok(
                requests.includes(expected),
                'Chromium did not request ' + expected
            );

            const selected = await page.evaluate(async () => {
                const matches = [
                    ...document.querySelectorAll('link[rel="icon"][media]')
                ].filter(l => matchMedia(l.media).matches);
                return Promise.all(
                    matches.map(async l => {
                        const img = new Image();
                        img.src = l.href;
                        await img.decode();
                        const canvas = document.createElement('canvas');
                        canvas.width = canvas.height = 32;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, 32, 32);
                        const rgba = ctx.getImageData(0, 0, 32, 32).data;
                        const visible = Array.from(rgba).filter(
                            (_, i) => i % 4 === 0 && rgba[i + 3] > 128
                        );
                        return {
                            path: new URL(l.href).pathname,
                            mean:
                                visible.reduce((a, b) => a + b, 0) /
                                visible.length
                        };
                    })
                );
            });
            assert.equal(selected.length, 1);
            assert.equal(selected[0].path, expected);
            assert.ok(
                colorScheme === 'dark'
                    ? selected[0].mean > 220
                    : selected[0].mean < 35
            );
        }
        console.log(
            'Verified Chromium favicon media selection and rendered contrast across theme changes'
        );
    } finally {
        await browser.close();
    }
} finally {
    await server.stop();
}
