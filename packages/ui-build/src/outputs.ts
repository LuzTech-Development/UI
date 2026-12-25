import {
    readFile,
    writeFile,
    mkdir,
    lstat,
    unlink,
    rename
} from 'node:fs/promises';
import { resolve, dirname, relative, sep, join } from 'node:path';
import { hash } from './assets.js';

export async function optionalFile(file: string) {
    try {
        return await readFile(file);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
        throw error;
    }
}
type Ownership = {
    files: Record<string, string>;
    heads: Record<string, { before: string; after: string }>;
};
// Keep provenance out of the published directory. Restore authored head tags
// on incremental runs so generated noindex, title and image never become inputs.
export async function outputState(root: string, dir: string) {
    const ledger = join(
        root,
        'node_modules/.cache/ui-build',
        'outputs-' + hash(dir) + '.json'
    );
    const previous: Ownership = JSON.parse(
        (await optionalFile(ledger))?.toString() ?? '{"files":{},"heads":{}}'
    );
    const next: Ownership = {
        files: Object.create(null),
        heads: Object.create(null)
    };
    const heads = new Map<string, string>();
    const head = (s: string) => s.match(/^[\s\S]*?<\/head\s*>/i)?.[0] ?? '';
    async function safePath(name: string) {
        const file = resolve(dir, name);
        if (!file.startsWith(dir + sep)) throw Error('Invalid output: ' + name);
        for (let part = file; part !== dir; part = dirname(part)) {
            const entry = await lstat(part).catch(
                (e: NodeJS.ErrnoException) => {
                    if (e.code !== 'ENOENT') throw e;
                }
            );
            if (entry?.isSymbolicLink())
                throw Error('Refusing symlink output: ' + name);
        }
        return file;
    }
    return {
        async input(name: string) {
            const file = await safePath(name);
            const html = await readFile(file, 'utf8');
            const original = head(html);
            const saved = previous.heads[name];
            const restored =
                saved?.after === hash(original) ? saved.before : original;
            heads.set(file, restored);
            return restored + html.slice(original.length);
        },
        async commit(outputs: Map<string, string | Buffer>) {
            for (const [file, data] of outputs) {
                const name = relative(dir, file);
                await safePath(name);
                if (heads.has(file)) {
                    next.heads[name] = {
                        before: heads.get(file)!,
                        after: hash(head(data.toString()))
                    };
                    continue;
                }
                const current = await optionalFile(file);
                if (current && previous.files[name] !== hash(current))
                    throw Error(
                        'Output collision: ' +
                            name +
                            '. Disable the other generator or choose a different output.'
                    );
                next.files[name] = hash(data);
            }
            for (const [file, data] of outputs) {
                await mkdir(dirname(file), { recursive: true });
                await writeFile(file, data);
            }
            for (const [name, digest] of Object.entries(previous.files)) {
                if (name in next.files) continue;
                const file = await safePath(name);
                const current = await optionalFile(file);
                if (current && hash(current) === digest) await unlink(file);
            }
            await mkdir(dirname(ledger), { recursive: true });
            await writeFile(ledger + '.tmp', JSON.stringify(next));
            await rename(ledger + '.tmp', ledger);
        }
    };
}
