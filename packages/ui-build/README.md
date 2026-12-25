# @luztech-development/ui-build

This package is private. See the [GitHub Packages installation guide](https://github.com/LuzTech-Development/UI/blob/main/docs/packages.md) for scope mapping and authentication.

Install `@luztech-development/ui` at the exact same version as this package. It is a required peer shared with the application.

Build-time metadata, icons and discovery for static Astro and Vite output. ESM with TypeScript declarations. The UI workspace consumes the local package directly.

```ts
// site.config.ts
import { defineSite } from '@luztech-development/ui-build';
import { website } from '@luztech-development/ui-build/presets';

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

Register `luztech(site)` from `@luztech-development/ui-build/astro` in Astro integrations or from `@luztech-development/ui-build/vite` in Vite plugins. The adapters process static HTML during builds and serve metadata and generated assets during development. Vite+ is tested alongside Vite. Production SSR is outside the scope of this package. Disable competing generators and remove public files that collide with generated outputs. Keep the output ledger under `node_modules/.cache/ui-build` for incremental builds. If you clear the cache, start with a clean output directory.

## Inputs and defaults

- Choose `website()` for indexable pages or `application()` for noindex pages and no sitemap. Both generate robots.txt. Disable competing sitemap and robots generators. Use `sitemap: false` or `robots: false` for independent opt-outs. Configure host-level robots.txt separately for subpath deployments.
- The existing HTML title and description win over site defaults. Use `routes` for page overrides. A route has a path and may set title, description, image, indexing, locale, translationKey and lastModified. Match translated slugs using a shared translationKey. For additional public URLs pass `sitemap.routes` as an array or async provider. Use `resolveI18n(site)` to read the normalized preferences, including storageKey and detectBrowserLanguage. The host handles storage, routing, browser-language detection and redirects. With `i18n: false`, the HTML language selects English or Portuguese metadata. Use `locale: 'en-US'` or `'pt-BR'` for a single-language fallback and the manifest. An explicit route locale takes precedence for page metadata.
- Application discovery defaults to the root and locale roots. Add `public: true` to other public entry routes. Use `public: false` to suppress discovery on any route. During development, the server learns HTML-level exclusions as pages render. Declare exclusions in configuration to apply them before the first visit.
- Use `favicon: true` or omit it for Clean in black and white. An object overrides icon, light or dark independently. Set false to leave authored favicon tags alone. Set `manifest.icons.variant` to choose a contrasting Apple and manifest icon independently of export order. It defaults to the first variant. Turn off both icon and manifest to skip these outputs.
- An explicit Open Graph image source can be a string or a map keyed by pt-BR and en-US. Local dimensions are measured. Supply dimensions for remote images. Otherwise the renderer creates PNG cards from titles, with one shared title and institutional social metadata for applications. Explicit image files must already be served by the project.
- For a fully independent build, provide your own local sources, including the favicon, and an explicit social image. For example, use `icon: { source: 'logo.svg', variants: ['color'] }` and `favicon: { icon: { source: 'symbol.svg' } }`. Use a monochrome currentColor SVG for adaptive rendering.

## Brand inputs

This package contains no brand assets. The site builds its own catalog first. A local `assets.directory` is relative to the project root and contains icons/clean.svg, icons/name.svg, background.png and fonts/SpaceGrotesk-VariableFont_wght.ttf. Only inputs required for selected outputs are read. Use trusted SVGs. PNG resizing and compositing use Sharp. Generated Wordmarks and cards require Inkscape with fontconfig. On headless Linux with no session bus, run the build under `dbus-run-session -- pnpm build` so Inkscape can initialize.

The package ships SHA-256 pins for the standard remote inputs from https://ui.luztech.dev.br/icons.json. The first build downloads the required inputs. For extra icons, custom catalogs or changed upstream files, run `pnpm exec ui-build assets:update site.config.mjs` with a trusted configuration module, or call `await updateAssets(site)`. Review and commit `assets.lock.json`. A project lock supersedes the built-in pins. Downloads must stay on the catalog's HTTPS origin. Builds verify hashes and fail on mismatches. Persist `node_modules/.cache/ui-build` or supply a local directory for offline builds.

### Additional catalog icons

```ts
const site = defineSite({
    extends: website(),
    name: 'Console',
    origin: 'https://console.example',
    assets: {
        icons: {
            console: {
                catalog: 'console',
                variants: ['color', 'white-inverted'],
                sizes: [64, 128]
            }
        }
    }
});
```

Import the default export from `virtual:luztech-assets` in an adapter project. For example, `assets.icons.console.color[64]` returns a fingerprinted URL on the consumer site. For TypeScript, add this declaration next to the configuration file.

```ts
declare module 'virtual:luztech-assets' {
    const assets: import('@luztech-development/ui-build').AssetMap<
        typeof import('./site.config').default
    >;
    export default assets;
}
```

Build scripts can also call `await assetMap(site, projectRoot, base)` to calculate the same URLs. The adapters emit the files.

**Using a generated Wordmark requires explicit written approval from LuzTech.** Generating an icon or downloading brand assets does not grant permission. See the [brand notice](https://github.com/LuzTech-Development/UI/blob/main/TRADEMARKS.md). Keep third-party licenses with redistributed files.

## Local validation

From the repository root run `pnpm install --frozen-lockfile`, `pnpm test:ui-build`, `pnpm build`, `pnpm verify:ssg`, `pnpm verify:dev` and `pnpm verify:pack`. Install Chromium with `pnpm exec playwright install chromium` and run `pnpm verify:browser` to check adaptive icons. The host's catalog pipeline also needs ImageMagick. No registry publication is needed.
