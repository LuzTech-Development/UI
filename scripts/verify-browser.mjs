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
        const origin = new URL(url).origin;
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(10000);
        await page.goto(origin + '/en-us/font/?token=secret#sample');
        const input = page.locator('input[type=text]').first();
        await input.waitFor();
        await page.waitForSelector('astro-island:not([ssr])');
        assert.ok(await input.evaluate(el => el.labels.length === 1));
        await input.fill('Hello UI');
        await page.getByText('Hello UI', { exact: true }).first().waitFor();
        const toggle = page.locator('a[data-preferred-locale]:visible').first();
        await toggle.focus();
        await page.keyboard.press('Enter');
        await page.waitForURL(origin + '/pt-br/font/#sample');
        assert.equal(
            await page.evaluate(() => localStorage.getItem('preferred-locale')),
            'pt-br'
        );
        await page.goto(origin + '/');
        await page.waitForURL(origin + '/pt-br/');
        await page.waitForFunction(
            () => customElements.get('lt-install') !== undefined
        );
        const prompt = page.locator('lt-install button');
        assert.equal(await prompt.isVisible(), false);
        await page.evaluate(() => {
            const event = new Event('beforeinstallprompt', {
                cancelable: true
            });
            event.prompt = async () => {
                document.body.dataset.prompt = 'yes';
            };
            window.dispatchEvent(event);
        });
        await prompt.click();
        assert.equal(
            await page.locator('body').getAttribute('data-prompt'),
            'yes'
        );
        assert.equal(await prompt.isVisible(), false);
        assert.deepEqual(errors, []);
        await page.setViewportSize({ width: 390, height: 800 });
        await page.locator('#menu-toggle').click();
        await page.locator('#mobile-menu').waitFor();
        await page.keyboard.press('Escape');
        await page.locator('#mobile-menu').waitFor({ state: 'hidden' });
        assert.deepEqual(errors, []);

        const blocked = await browser.newPage({ locale: 'pt-BR' });
        await blocked.addInitScript(() =>
            Object.defineProperty(window, 'localStorage', {
                get() {
                    throw Error('disabled');
                }
            })
        );
        await blocked.goto(origin + '/');
        await blocked.waitForURL(origin + '/pt-br/', { timeout: 10000 });
        const plain = await browser.newPage({ javaScriptEnabled: false });
        await plain.goto(origin + '/');
        for (const lang of ['en-us', 'pt-br'])
            assert.ok(
                await plain.locator('a[href$="/' + lang + '/"]').isVisible()
            );
        console.log(
            'Verified language selection, blocked storage, no-JS links, React hydration and install prompt'
        );
        console.log(
            'Verified Chromium favicon media selection and rendered contrast across theme changes'
        );
    } finally {
        await browser.close();
    }
} finally {
    await server.stop();
}
