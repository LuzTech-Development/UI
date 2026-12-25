import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { options, type SiteConfig } from './site.js';

const paths = {
    clean: 'icons/clean.svg',
    name: 'icons/name.svg',
    background: 'background.png',
    font: 'fonts/SpaceGrotesk-VariableFont_wght.ttf'
};
type Key = keyof typeof paths;
type Lock = Record<Key, { url: string; sha256: string }>;
export const hash = (data: Buffer | string) =>
    createHash('sha256').update(data).digest('hex');
const catalog = (site: SiteConfig) =>
    new URL(
        options(site.assets).catalog ?? 'https://ui.luztech.dev.br/icons.json'
    );
async function download(url: URL, origin: string, mime: string) {
    if (
        url.protocol !== 'https:' ||
        url.origin !== origin ||
        url.username ||
        url.password
    )
        throw new Error('Invalid brand asset URL');
    const response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(15000)
    });
    const type = response.headers.get('content-type')?.split(';')[0];
    if (
        !response.ok ||
        !type ||
        !mime.split('|').includes(type) ||
        !response.body
    )
        throw new Error('Unexpected response for ' + url);
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response.body) {
        bytes += chunk.length;
        if (bytes > 8 * 1024 * 1024) throw new Error('Brand asset too large');
        chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
}
const mime = (key: Key) =>
    key === 'font'
        ? 'font/ttf|application/octet-stream|application/x-font-ttf'
        : key === 'background'
          ? 'image/png'
          : 'image/svg+xml';
const cacheFile = (root: string, digest: string) =>
    join(root, 'node_modules/.cache/ui-build', digest);
async function cache(root: string, data: Buffer) {
    const file = cacheFile(root, hash(data));
    await mkdir(resolve(file, '..'), { recursive: true });
    await writeFile(file, data);
}
// Explicit update only. A normal build must never trust a new remote digest.
export async function updateAssets(site: SiteConfig, root = process.cwd()) {
    const url = catalog(site);
    const { icons } = JSON.parse(
        (await download(url, url.origin, 'application/json')).toString()
    );
    const lock = {} as Lock;
    for (const key of Object.keys(paths) as Key[]) {
        const src = new URL(
            key === 'clean' || key === 'name' ? icons[key].svg : paths[key],
            url
        );
        const data = await download(src, url.origin, mime(key));
        lock[key] = { url: src.href, sha256: hash(data) };
        await cache(root, data);
    }
    await writeFile(
        resolve(root, options(site.assets).lock ?? 'assets.lock.json'),
        JSON.stringify(lock, null, 2) + '\n'
    );
}

export function assets(site: SiteConfig, root: string) {
    const opts = options(site.assets);
    const memo = new Map<Key, Promise<Buffer>>();
    async function load(key: Key): Promise<Buffer> {
        if (opts.directory)
            return readFile(resolve(root, opts.directory, paths[key]));
        if (site.assets === false || opts.vendor === false)
            throw new Error(
                'Provide a local assets.directory or disable brand-dependent outputs'
            );
        const lockPath = resolve(root, opts.lock ?? 'assets.lock.json');
        const lock: Lock = JSON.parse(
            await readFile(lockPath, 'utf8').catch(() => {
                throw new Error(
                    'Missing ' +
                        lockPath +
                        '. Run updateAssets(site) and review the lock first.'
                );
            })
        );
        const entry = lock[key];
        if (!entry || !/^[a-f0-9]{64}$/.test(entry.sha256))
            throw new Error('Invalid asset lock for ' + key);
        const hit =
            opts.cache !== false
                ? await readFile(cacheFile(root, entry.sha256)).catch(
                      () => null
                  )
                : null;
        const data =
            hit ??
            (await download(
                new URL(entry.url),
                catalog(site).origin,
                mime(key)
            ));
        if (hash(data) !== entry.sha256)
            throw new Error('Integrity mismatch: ' + key);
        if (!hit && opts.cache !== false) await cache(root, data);
        return data;
    }
    return (key: Key) => {
        if (!memo.has(key)) memo.set(key, load(key));
        return memo.get(key)!;
    };
}
