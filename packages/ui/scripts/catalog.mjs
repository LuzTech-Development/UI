import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';

// Static bindings let bundlers discard every unreferenced SVG. Keep the small
// legacy name lookup separate so dynamic names never retain the full catalog.
const root = 'node_modules/@fluentui/svg-icons/icons';
const files = (await readdir(root, { recursive: true }))
    .filter(file => file.endsWith('.svg'))
    .sort();
const names = new Set();
const header =
    "/*! Microsoft Fluent UI System Icons, MIT. See THIRD-PARTY.md */\nexport * from './icons.generated.js';\n";
const bindings = [];
for (let i = 0; i < files.length; i += 64) {
    const batch = files.slice(i, i + 64);
    const sources = await Promise.all(
        batch.map(file => readFile(root + '/' + file, 'utf8'))
    );
    for (const [index, file] of batch.entries()) {
        const folder = dirname(file);
        const suffix =
            folder === '.'
                ? ''
                : folder.replace(/[^a-z0-9]/gi, '').toUpperCase();
        const name =
            basename(file, '.svg')
                .split('_')
                .map(part => part[0].toUpperCase() + part.slice(1))
                .join('') + suffix;
        if (names.has(name) || !/^[A-Z]\w+$/.test(name))
            throw Error('Invalid icon export: ' + file);
        names.add(name);
        const svg = sources[index].trim();
        bindings.push(
            'export const ' + name + ' = ' + JSON.stringify(svg) + ';'
        );
    }
}
await writeFile('dist/icons.js', header + bindings.join('\n'));
await writeFile(
    'dist/icons.d.ts',
    header +
        Array.from(
            names,
            name => 'export declare const ' + name + ': string;'
        ).join('\n')
);
