import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { hash } from './assets.js';

// Cache binary results by source bytes, render parameters and renderer versions.
// A verified zero-copy file in the output dir is never the source of the cache.
export function renderer(root: string, enabled: boolean) {
    return async (
        inputs: (string | Buffer | number)[],
        render: () => Promise<Buffer>
    ) => {
        if (!enabled) return render();
        const key = hash(
            JSON.stringify([
                'render-v2',
                sharp.versions,
                ...inputs.map(i => (Buffer.isBuffer(i) ? hash(i) : i))
            ])
        );
        const file = join(root, 'node_modules/.cache/ui-build/render', key);
        const entry = await readFile(file).catch(() => null);
        if (
            entry &&
            entry.subarray(0, 64).toString() === hash(entry.subarray(64))
        )
            return entry.subarray(64);
        const bytes = await render();
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, Buffer.concat([Buffer.from(hash(bytes)), bytes]));
        return bytes;
    };
}
