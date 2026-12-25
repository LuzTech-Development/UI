# @luztech/ui-build

Build-time metadata, icons and discovery for static Astro and Vite output. ESM with TypeScript declarations. The UI workspace consumes the local package directly.

```ts
// site.config.ts
import { defineSite } from '@luztech/ui-build';
import { website } from '@luztech/ui-build/presets';

export default defineSite({
    extends: website(),
    name: 'Example',
    origin: 'https://www.example',
    assets: { directory: 'public' },
    icon: { catalog: 'clean', variants: ['color'] },
    favicon: true,
    openGraph: { image: { source: '/preview.png' } }
});
```

Register `luztech(site)` from `@luztech/ui-build/astro` in Astro integrations or from `@luztech/ui-build/vite` in Vite plugins. Use a clean output directory. Both hooks process emitted HTML during production builds. Inspect the finished output with preview. Development servers and SSR are outside this first release.

## Inputs and defaults

- Choose `website()` for indexable pages or `application()` for noindex pages and no sitemap. Both generate robots.txt. Disable competing sitemap and robots generators. Use `sitemap: false` or `robots: false` for independent opt-outs. Configure host-level robots.txt separately for subpath deployments.
- The existing HTML title and description win over site defaults. Use `routes` for page overrides. A route has a path and may set title, description, image, indexing, locale, translationKey and lastModified. Match translated slugs using a shared translationKey. For additional public URLs pass `sitemap.routes` as an array or async provider. The host owns routing, browser-language detection and redirects.
- Use `favicon: true` or omit it for Clean in black and white. An object overrides icon, light or dark independently. Set false to leave authored favicon tags alone. The first application icon variant supplies the Apple and manifest icons. Turn off both icon and manifest to skip these outputs.
- An explicit Open Graph image source can be a string or a map keyed by pt-BR and en-US. Supply dimensions if different from 1200 × 630. Otherwise the renderer creates PNG cards from titles, with one shared title for applications. Explicit image files must already be served by the project.
- For a fully independent build, provide your own local sources, including the favicon, and an explicit social image. For example, use `icon: { source: 'logo.svg', variants: ['color'] }` and `favicon: { icon: { source: 'symbol.svg' } }`. Use a monochrome currentColor SVG for adaptive rendering.

## Brand inputs

This package contains no brand assets. The site builds its own catalog first. A local `assets.directory` is relative to the project root and contains icons/clean.svg, icons/name.svg, background.png and fonts/SpaceGrotesk-VariableFont_wght.ttf. Only inputs required for selected outputs are read. Use trusted SVGs. PNG resizing and compositing use Sharp. Generated Wordmarks and cards require Inkscape with fontconfig. CI should pin the renderer.

Remote consumers can omit directory and run `await updateAssets(site)` from the package root export in a trusted setup script. Review and commit assets.lock.json before building. The default catalog is https://ui.luztech.dev.br/icons.json. Catalog downloads must stay on the same HTTPS origin. Normal builds verify pinned SHA-256 digests and use node_modules/.cache/ui-build. Retain the cache or vendor the original files for offline builds. Refresh explicitly after reviewing upstream changes.

**Using a generated Wordmark requires explicit written approval from LuzTech.** Generating an icon or downloading brand assets does not grant permission. See the [brand notice](https://github.com/LuzTech-Development/UI/blob/main/TRADEMARKS.md). Keep third-party licenses with redistributed files.

## Local validation

From the repository root run `pnpm install --frozen-lockfile`, `pnpm test:ui-build`, `pnpm build`, then `pnpm verify:ssg`. The host's catalog pipeline also needs ImageMagick. No registry publication is needed.
