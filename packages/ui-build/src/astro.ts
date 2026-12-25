import type { AstroIntegration } from 'astro';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.js';
import { development, middlewareId } from './dev.js';
import type { Route, SiteConfig } from './site.js';

export function luztech(site: SiteConfig): AstroIntegration {
    let root: string, base: string;
    let routes: Route[] = [];
    return {
        name: '@luztech-development/ui-build',
        hooks: {
            'astro:config:setup': ({
                updateConfig,
                command,
                addMiddleware
            }) => {
                const dev = command === 'dev';
                if (dev)
                    addMiddleware({ order: 'pre', entrypoint: middlewareId });
                updateConfig({
                    site: site.origin,
                    vite: {
                        plugins: [
                            development(site, dev ? () => routes : undefined)
                        ]
                    }
                });
            },
            'astro:routes:resolved': ({ routes: all }) => {
                routes = all.flatMap(r =>
                    r.type === 'page' && r.pathname && r.pathname !== '/'
                        ? [{ path: r.pathname as Route['path'] }]
                        : []
                );
            },
            'astro:config:done': ({ config }) => {
                if (config.output !== 'static')
                    throw new Error('ui-build requires static output');
                root = fileURLToPath(config.root);
                base = config.base;
            },
            'astro:build:done': async ({ dir, logger }) => {
                const files = await buildSite(site, {
                    root,
                    base,
                    outDir: fileURLToPath(dir)
                });
                logger.info('Prepared ' + files.length + ' static outputs');
            }
        }
    };
}
