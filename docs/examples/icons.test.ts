import { faviconPlan } from './favicon.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defineIcon, pngFilename } from './icons.ts';

test('only generated Wordmarks warn, regardless of their label', t => {
    const warning = t.mock.method(console, 'warn', () => {});
    for (const catalog of ['clean', 'name'] as const) {
        defineIcon({ catalog, variants: ['color-inverted'] });
    }
    defineIcon({ source: './custom.svg', variants: ['black'] });
    assert.equal(warning.mock.callCount(), 0);
    for (const text of ['Analytics', 'LuzTech', 'Clean']) {
        defineIcon({
            recipe: 'luztech-wordmark',
            text,
            variants: ['color', 'color-inverted']
        });
    }
    assert.equal(warning.mock.callCount(), 3);
    assert.match(
        warning.mock.calls[0].arguments[0],
        /explicit written approval from LuzTech/
    );
    assert.throws(
        () =>
            defineIcon({
                recipe: 'luztech-wordmark',
                text: ' ',
                variants: ['white']
            }),
        /blank/
    );
});

test('all six variants preserve existing filenames', () => {
    for (const color of ['black', 'white', 'color'] as const) {
        assert.equal(pngFilename(color), color + '.png');
        assert.equal(
            pngFilename(`${color}-inverted`),
            'inverted/' + color + '.png'
        );
    }
});

test('favicon fallback precedes both scheme-specific SVGs', () => {
    const [fallback, light, dark] = faviconPlan();
    assert.equal(fallback.link.href, '/favicon-32x32.png');
    assert.equal('media' in fallback.link, false);
    assert.ok('media' in light.link && 'media' in dark.link);
    assert.ok('variant' in light && 'variant' in dark);
    assert.equal(light.link.media, '(prefers-color-scheme: light)');
    assert.equal(dark.link.media, '(prefers-color-scheme: dark)');
    assert.equal(light.variant, 'black');
    assert.equal(dark.variant, 'white');
    const custom = faviconPlan(
        { light: 'color', dark: 'color-inverted' },
        '/docs/'
    );
    assert.ok('variant' in custom[2]);
    assert.equal(custom[2].variant, 'color-inverted');
    assert.equal(custom[2].link.href, '/docs/favicon-dark.svg');
    assert.deepEqual(faviconPlan(false), []);
});
