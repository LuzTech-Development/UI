import type { Plugin, ResolvedConfig } from 'vite';
import { buildSite } from './build.js';
import type { SiteConfig } from './site.js';

export function luztech(site: SiteConfig): Plugin {
    let config: ResolvedConfig;
    return {
        name: '@luztech/ui-build',
        apply: 'build',
        enforce: 'post',
        configResolved(resolved) {
            config = resolved;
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
