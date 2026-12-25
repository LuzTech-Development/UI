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
