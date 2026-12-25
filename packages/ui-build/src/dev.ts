import { resolve, relative, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Plugin } from 'vite';
import type { MiddlewareHandler } from 'astro';
import type { SiteConfig, Route } from './site.js';
import { assetMap } from './assets.js';
import { prepare } from './build.js';

const types: Record<string, string> = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.xml': 'application/xml',
    '.txt': 'text/plain',
    '.webmanifest': 'application/manifest+json'
};
const moduleId = 'virtual:luztech-assets';
export const middlewareId = 'virtual:luztech-ui-build-middleware';

// Vite owns the asset responses. Astro hands rendered HTML back to the same
// dev server via an SSR-only middleware, keeping config and callbacks in Node.
export function development(
    site: SiteConfig,
    astroRoutes?: () => Route[]
): Plugin {
    const bridge = 'ui-build:' + randomUUID();
    const registry = globalThis as typeof globalThis &
        Record<string, MiddlewareHandler>;
    let root: string, base: string, dir: string;
    const generated = new Map<string, string | Buffer>();
    async function generate(pathname?: string, html?: string) {
        const inputs = new Map<string, string>();
        const route = pathname?.startsWith(base)
            ? pathname.slice(base.length)
            : pathname?.replace(/^\//, '');
        const file = route?.endsWith('.html')
            ? route
            : (route ? route.replace(/\/$/, '') + '/' : '') + 'index.html';
        if (html !== undefined) inputs.set(file, html);
        const routes = [...(astroRoutes?.() ?? []), ...(site.routes ?? [])];
        const outputs = await prepare(
            { ...site, routes },
            { root, base, outDir: dir },
            inputs
        );
        for (const [output, data] of outputs) {
            if (extname(output) !== '.html')
                generated.set(
                    base + relative(dir, output).replaceAll('\\', '/'),
                    data
                );
        }
        return outputs.get(resolve(dir, file))?.toString() ?? html ?? '';
    }
    return {
        name: '@luztech/ui-build:assets',
        configResolved(config) {
            root = config.root;
            base = config.base;
            dir = config.publicDir || resolve(root, 'public');
        },
        resolveId(id) {
            if (id === moduleId || (astroRoutes && id === middlewareId))
                return '\0' + id;
        },
        async load(id, opts) {
            if (id === '\0' + moduleId)
                return (
                    'export default ' +
                    JSON.stringify(await assetMap(site, root, base))
                );
            if (id === '\0' + middlewareId && opts?.ssr)
                return (
                    'export const onRequest = (...args) => globalThis[' +
                    JSON.stringify(bridge) +
                    '](...args)'
                );
        },
        async configureServer(server) {
            if (astroRoutes) {
                registry[bridge] = async (context, next) => {
                    const response = await next();
                    if (
                        !response.headers
                            .get('content-type')
                            ?.includes('text/html') ||
                        response.status !== 200
                    )
                        return response;
                    const html = await generate(
                        context.url.pathname,
                        await response.text()
                    );
                    const headers = new Headers(response.headers);
                    headers.delete('content-length');
                    return new Response(html, {
                        status: response.status,
                        headers
                    });
                };
                server.httpServer?.once('close', () => {
                    delete registry[bridge];
                });
            }
            await generate();
            server.middlewares.use((req, res, next) => {
                const path = req.url?.split('?')[0] ?? '';
                const data = generated.get(path);
                if (data === undefined) return next();
                res.setHeader(
                    'Content-Type',
                    types[extname(path)] ?? 'application/octet-stream'
                );
                res.setHeader('Cache-Control', 'no-store');
                res.end(data);
            });
        },
        transformIndexHtml: {
            order: 'post',
            async handler(html, ctx) {
                if (!ctx.server || astroRoutes) return html;
                return generate(ctx.path, html);
            }
        }
    };
}
