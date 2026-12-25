import type { AstroIntegration } from 'astro';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.js';
import type { SiteConfig } from './site.js';

export function luztech(site: SiteConfig): AstroIntegration {
    let root: string, base: string;
    return {
        name: '@luztech/ui-build',
        hooks: {
            'astro:config:setup': ({ updateConfig }) => {
                updateConfig({ site: site.origin });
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
