import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { Copy24Regular } from '@luztech-development/ui/icons';
test('a single Fluent SVG import excludes the rest of the catalog', async () => {
    const result = await build({
        configFile: false,
        logLevel: 'silent',
        build: {
            write: false,
            lib: { entry: 'test/catalog-entry.mjs', formats: ['es'] }
        }
    });
    const bundle = Array.isArray(result) ? result[0] : result;
    const output = bundle.output.map(chunk => chunk.code).join('');
    assert.ok(
        output.includes(Copy24Regular.slice(100, 150)) && output.length < 3000,
        'Only the imported icon should ship'
    );
    console.log('Single-icon bundle bytes', Buffer.byteLength(output));
});
