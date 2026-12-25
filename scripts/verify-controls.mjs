import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { dev } from 'astro';
import react from '@astrojs/react';
const server = await dev({
    root: new URL('../fixtures/ui/', import.meta.url).pathname,
    integrations: [react()],
    devToolbar: { enabled: false },
    server: { host: '127.0.0.1', port: 0 },
    logLevel: 'error'
});
try {
    const origin = 'http://127.0.0.1:' + server.address.port;
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(6000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.setViewportSize({ width: 1360, height: 850 });
        await page.goto(origin + '/');
        await page.waitForFunction(
            () => customElements.get('lt-tabs') !== undefined
        );
        await page.waitForSelector('astro-island:not([ssr])', {
            state: 'attached'
        });
        const list = page.getByRole('tablist');
        assert.equal(await list.getAttribute('aria-orientation'), 'vertical');
        const primary = page.getByRole('button', {
            name: 'Create',
            exact: true
        });
        const background = () =>
            primary.evaluate(el => getComputedStyle(el).backgroundColor);
        assert.equal(await background(), 'rgb(101, 220, 166)');
        async function checkChevron(combo, rtl = false) {
            const measures = await combo.evaluate(el => {
                const box = el.getBoundingClientRect();
                const icon = el
                    .closest('[data-ui-combo]')
                    .querySelector('svg')
                    .getBoundingClientRect();
                return {
                    y: Math.abs(
                        box.top + box.height / 2 - icon.top - icon.height / 2
                    ),
                    right: box.right - icon.right,
                    left: icon.left - box.left,
                    padding: parseFloat(getComputedStyle(el).paddingInlineEnd)
                };
            });
            assert.ok(
                measures.y < 1 &&
                    Math.abs((rtl ? measures.left : measures.right) - 12) < 1 &&
                    measures.padding >= 36,
                JSON.stringify(measures)
            );
        }
        const theme = page.getByRole('combobox', { name: 'Theme' });
        await checkChevron(theme);
        await theme.fill('light');
        await page.keyboard.press('Enter');
        await page.waitForFunction(
            () =>
                getComputedStyle(
                    document.querySelector('[data-ui-button=primary]')
                ).backgroundColor === 'rgb(15, 108, 189)'
        );
        await primary.click();
        await page.locator('#create-demo[open]').waitFor();
        await page.mouse.click(15, 15);
        await page.locator('#create-demo').waitFor({ state: 'hidden' });
        assert.ok(await primary.evaluate(el => document.activeElement === el));
        await page.getByRole('tab', { name: 'Controls' }).focus();
        await page.keyboard.press('ArrowDown');
        const edit = page.getByRole('button', { name: 'Edit project' });
        await edit.click();
        const editor = page.locator('dialog[data-columns="2"]');
        const columns = () =>
            editor
                .locator(':scope > [data-ui-body]')
                .evaluate(
                    el =>
                        getComputedStyle(el).gridTemplateColumns.split(' ')
                            .length
                );
        assert.equal(await columns(), 2);
        const project = page.getByLabel('Project name');
        const city = page.getByRole('combobox', { name: 'City' });
        await checkChevron(city);
        // Simulate a refresh that replaces the highlighted option without blurring.
        const refresh = () =>
            page.locator('#refresh-options').evaluate(button => button.click());
        await city.fill('sao');
        await refresh();
        await page.waitForFunction(
            () => document.querySelector('#city').options[2].value === 'sc'
        );
        assert.equal(await city.inputValue(), 'sao');
        assert.equal(
            await page.getByRole('option', { name: 'São Paulo' }).count(),
            0
        );
        await city.press('Enter');
        assert.equal(await page.locator('#city').inputValue(), 'rio');
        await city.press('Escape');
        await city.fill('a');
        await city.press('End');
        await refresh();
        await page.waitForFunction(
            () => document.querySelector('#city').options[2].value === 'cwb'
        );
        await city.press('Enter');
        assert.equal(await page.locator('#city').inputValue(), 'cwb');
        await refresh();
        await city.fill('sao');
        assert.equal(await page.getByRole('option').count(), 2);
        assert.equal(
            await page
                .getByRole('option', { name: 'São Carlos' })
                .getAttribute('aria-disabled'),
            'true'
        );
        await page.keyboard.press('Enter');
        assert.equal(await city.inputValue(), 'São Paulo');
        assert.equal(
            await page
                .locator('#edit-demo')
                .evaluate(form => new FormData(form).get('city')),
            'sp'
        );
        await city.fill('unknown');
        await page.getByText('No matching city').waitFor();
        await page.keyboard.press('Escape');
        assert.ok(await editor.isVisible());
        assert.equal(await city.inputValue(), 'São Paulo');
        await project.fill('New name');
        await page.keyboard.press('Escape');
        const nested = page.locator('dialog[data-nested][open]');
        await nested.waitFor();
        await page.keyboard.press('Escape');
        await nested.waitFor({ state: 'hidden' });
        assert.equal(await project.inputValue(), 'New name');
        await page.setViewportSize({ width: 390, height: 800 });
        await page.waitForFunction(
            () =>
                document
                    .querySelector('[role=tablist]')
                    .getAttribute('aria-orientation') === 'horizontal'
        );
        assert.equal(await columns(), 1);
        await editor.evaluate(el =>
            Promise.allSettled(el.getAnimations().map(a => a.finished))
        );
        const box = await editor.boundingBox();
        assert.ok(box.width === 390 && Math.abs(box.y + box.height - 800) < 1);
        await checkChevron(city);
        await city.fill('parana');
        await page.getByRole('option', { name: 'Curitiba' }).click();
        assert.equal(await city.inputValue(), 'Curitiba');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await editor.waitFor({ state: 'hidden' });
        await page.getByText('New name', { exact: true }).first().waitFor();
        const rail = await list.boundingBox();
        assert.ok(Math.abs(rail.y + rail.height - 800) < 1);
        await page.getByRole('button', { name: 'Long form' }).click();
        const fullscreen = page.locator('#long-demo');
        await fullscreen.evaluate(el =>
            Promise.allSettled(el.getAnimations().map(a => a.finished))
        );
        assert.equal((await fullscreen.boundingBox()).height, 800);
        await fullscreen.locator('input').last().focus();
        assert.ok(
            await fullscreen
                .locator('[data-ui-body]')
                .evaluate(el => el.scrollTop > 0)
        );
        await page.keyboard.press('Escape');
        await fullscreen.waitFor({ state: 'hidden' });
        await page.getByRole('tab', { name: 'Dialogs' }).focus();
        await page.keyboard.press('ArrowRight');
        await page
            .getByRole('heading', { name: 'Fluent System Icons' })
            .waitFor();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.keyboard.press('End');
        assert.equal(
            await page
                .locator('[data-ui-motion=spin]')
                .evaluate(el => getComputedStyle(el).animationName),
            'none'
        );
        assert.ok(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth
            )
        );

        await checkChevron(theme);
        await page.locator('html').evaluate(el => (el.dir = 'rtl'));
        await checkChevron(theme, true);
        const plain = await browser.newPage({ javaScriptEnabled: false });
        await plain.goto(origin + '/');
        await plain.selectOption('#theme-picker', 'light');
        assert.equal(
            await plain.locator('#theme-picker').inputValue(),
            'light'
        );
        await checkChevron(plain.locator('#theme-picker'));
        assert.deepEqual(errors, []);
        console.log(
            'Verified Fluent themes, tabs, dialogs, drawer, fullscreen forms and reduced motion'
        );
    } finally {
        await browser.close();
    }
} finally {
    await server.stop();
}
