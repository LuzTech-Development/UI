import type { Plugin, ResolvedConfig } from 'vite';
import { buildSite } from './build.js';
import type { SiteConfig } from './site.js';
import { development } from './dev.js';

export function luztech(site: SiteConfig): Plugin {
    let config: ResolvedConfig;
    const common = development(site);
    return {
        ...common,
        name: '@luztech-development/ui-build',
        enforce: 'post',
        configResolved(resolved) {
            config = resolved;
            if (typeof common.configResolved === 'function')
                common.configResolved.call(this, resolved);
        },
        async writeBundle(options, bundle) {
            const htmlFiles = Object.keys(bundle).filter(f =>
                f.endsWith('.html')
            );
            if (!htmlFiles.length) return;
            await buildSite(site, {
                root: config.root,
                outDir: options.dir ?? config.build.outDir,
                base: config.base,
                htmlFiles
            });
        }
    };
}
