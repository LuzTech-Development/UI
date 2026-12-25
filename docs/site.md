# Site configuration and presets

**Implementation status.** The [workspace package](../packages/ui-build/README.md) implements static builds and local development for Astro and Vite (including Vite+). The examples below use illustrative domains. Default remote assets use bundled checksums. For additional icons, configure a local directory or initialize the asset lock as described in the package README. The host handles navigation and client language preferences.

## Choose a preset

| Default                           | `application()` for API-Template           | `website()` for Static-Page-Template |
| --------------------------------- | ------------------------------------------ | ------------------------------------ |
| Robots meta                       | `noindex, nofollow`                        | `index, follow`                      |
| Generate robots.txt               | Yes, no sitemap directive                  | Yes, advertise sitemap               |
| Sitemap                           | Off                                        | On                                   |
| Canonical and language alternates | Public entry points only                   | Each published translation           |
| Open Graph and Twitter            | Shared institutional preview               | Page and language specific           |
| Locale routing                    | Existing router and localized HTML entries | Static localized paths               |
| Languages                         | pt-BR and en-US                            | pt-BR and en-US                      |
| Favicon                           | Adaptive Clean                             | Adaptive Clean                       |
| Manifest and install icons        | On                                         | On                                   |
| Offline service worker            | Off                                        | Off                                  |

Use one preset per site. Omission inherits the preset. For features that accept options, `true` enables defaults, `false` disables generation and an object enables the feature while overriding only supplied fields. Merge nested options by key and replace arrays as a unit. Plain switches such as indexing are booleans. The site-wide indexing veto takes precedence over sitemap options.

For applications, only `/` and configured locale roots are public entry points by default. Declare additional entries in `routes` with `{ path: '/help/', public: true }`. Private pages receive no canonical or language links and stay out of the sitemap, including when indexing is enabled. Mark any entry with `public: false` to keep it private. This controls discovery only. Enforce access control on the server.

## Minimal Console application

```ts
import { defineSite } from '@luztech-development/ui-build';
import { application } from '@luztech-development/ui-build/presets';

export default defineSite({
    extends: application(),
    name: 'Console',
    origin: 'https://console.example',
    description: {
        'pt-BR': 'Portal do cliente para projetos e solicitações.',
        'en-US': 'Client portal for projects and requests.'
    }
});
```

The LuzTech defaults derive “LuzTech Console” as the title, “Console” as the short name, and “LuzTech Development” as the author. The application icon uses the product Wordmark, while the tab uses Clean. Both templates default to pt-BR with en-US available. Existing sites may keep an English fallback. Omit missing descriptions from metadata rather than inventing copy.

> [!WARNING]
> Using a generated Wordmark requires explicit written approval from LuzTech, including when the preset derives it from the product name. A local icon or the unmodified Clean mark can be selected instead. See [brand rules](licensing.md#generated-wordmarks).

## Complete Console application

This expands the same configuration to show the override surface. The Console example keeps its dark application chrome, both localized entry points and a stable installation ID. The browser tab still follows the browser preference.

```ts
import { defineSite } from '@luztech-development/ui-build';
import { application } from '@luztech-development/ui-build/presets';

export default defineSite({
    extends: application(),
    name: 'Console',
    title: 'LuzTech Console',
    shortName: 'Console',
    author: 'LuzTech Development',
    origin: 'https://console.example',
    description: {
        'pt-BR': 'Portal do cliente para projetos e solicitações.',
        'en-US': 'Client portal for projects and requests.'
    },
    i18n: {
        locales: ['pt-BR', 'en-US'],
        defaultLocale: 'pt-BR',
        storageKey: 'preferred-locale',
        detectBrowserLanguage: true,
        prefixDefaultLocale: true,
        trailingSlash: true
    },
    theme: { color: '#0a0d10', background: '#0a0d10', colorScheme: 'dark' },
    indexing: false,
    canonical: true,
    alternateLanguages: true,
    sitemap: false,
    robots: true,
    icon: {
        recipe: 'luztech-wordmark',
        text: 'Console',
        variants: ['black', 'white', 'color', 'color-inverted'],
        sizes: [64, 128, 192, 256, 512, 1024]
    },
    favicon: { icon: { catalog: 'clean' }, light: 'black', dark: 'white' },
    openGraph: {
        type: 'website',
        siteName: 'LuzTech Console',
        image: {
            recipe: 'luztech-social-card',
            width: 1200,
            height: 630,
            alt: {
                'pt-BR': 'LuzTech Console — Portal do cliente',
                'en-US': 'LuzTech Console — Client portal'
            }
        },
        twitter: { card: 'summary_large_image' }
    },
    manifest: {
        id: '/',
        startUrl: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        icons: { variant: 'white', sizes: [192, 512], maskable: true },
        apple: { touchIcon: 180, capable: true, title: 'LuzTech Console' }
    },
    assets: {
        vendor: true,
        catalog: 'https://ui.luztech.dev.br/icons.json',
        cache: true,
        integrity: true,
        output: '/assets/brand'
    }
});
```

Use `favicon: true` for the same behavior, or `favicon: { dark: 'color' }` to change just the dark appearance. The asset output is a public URL prefix resolved inside the build directory. Build-time settings and callbacks stay out of the client bundle.

## Minimal public website

```ts
import { defineSite } from '@luztech-development/ui-build';
import { website } from '@luztech-development/ui-build/presets';

export default defineSite({
    extends: website(),
    name: 'Example',
    origin: 'https://www.example'
});
```

## Public website with custom crawl rules

```ts
import { defineSite } from '@luztech-development/ui-build';
import { website } from '@luztech-development/ui-build/presets';

export default defineSite({
    extends: website(),
    name: 'Example',
    origin: 'https://www.example',
    icon: { catalog: 'clean', variants: ['color'] },
    favicon: true,
    sitemap: {
        exclude: ['/404', '/admin/**', '/preview/**'],
        includeAlternates: true,
        lastModified: 'content'
    },
    robots: {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/admin/', '/preview/'] }
        ]
    }
});
```

The expected root `/robots.txt` for this example is:

```txt
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /preview/

Sitemap: https://www.example/sitemap-index.xml
```

## Sitemap and robots.txt contract

1. Build a shared route inventory with final paths, locale, translation key, canonical, publication state, indexing and optional content timestamp. Use it for HTML, localized cards and XML. Normalize origin, base path and trailing slashes once. Strip tracking parameters and fragments.
2. Include only published, canonical, indexable pages. Exclude redirects, errors, drafts, private routes and duplicates. Apply sitemap exclusion globs to normalized paths, including locale-stripped paths. Robots rules use literal deployment paths, so list localized prefixes explicitly where required.
3. For each translation group, write one URL per eligible page. Each entry links to itself and every eligible sibling. Match translation keys across different slugs. Leave absent translations out. Emit x-default only for a valid neutral destination. Omit lastmod if the content timestamp is unknown. Never use build time as a substitute.
4. With eligible routes, emit `sitemap-index.xml` and one or more shards beginning with `sitemap-0.xml`. Escape XML and advertise the actual index URL in the head and generated robots.txt. With zero eligible routes, report the empty result and omit the index, shards and discovery links. Remove stale generated files on rebuild.
5. `indexing: false` writes a robots meta directive in initial HTML and suppresses sitemap output even if requested. Warn on contradictory settings. A public application must opt into both indexing and sitemap generation. `sitemap: false` alone leaves indexing unchanged. `robots: false` skips file generation independently of the meta tag and sitemap.
6. By default both presets emit `User-agent: *` and `Allow: /`. Let crawlers read the application's noindex directive. Blocking a URL can prevent that. Never put noindex in robots.txt. Keep authorization on the server and sensitive URLs out of public output. For subpath deployments coordinate the single origin-root robots.txt with the host.

Example shard for translated slugs:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>https://www.example/pt-br/sobre/</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="https://www.example/pt-br/sobre/"/>
    <xhtml:link rel="alternate" hreflang="en-US" href="https://www.example/en-us/about/"/>
  </url>
  <url>
    <loc>https://www.example/en-us/about/</loc>
    <xhtml:link rel="alternate" hreflang="pt-BR" href="https://www.example/pt-br/sobre/"/>
    <xhtml:link rel="alternate" hreflang="en-US" href="https://www.example/en-us/about/"/>
  </url>
</urlset>
```

## Adapter migration and verification

- **Astro** — register `luztech(site)` in integrations. The shared emitter inspects the final HTML from both adapters. It replaces the separate Astro sitemap integration and robots endpoint. The UI site keeps its en-US fallback. Supply extra published routes explicitly. Detect collisions with existing files and tell the maintainer which generator to disable.
- **Vite** — register `luztech(site)` alongside React. Preserve the existing initial screen plugin and HTML entries for /, /pt-br/ and /en-us/. Use explicit public routes or an async route provider for sitemap discovery. Never infer public URLs from the authenticated router. For an example see [public route configuration](examples/site.routes.ts).
- **Verification** — compare initial HTML, alternate links, XML namespaces, absolute URLs, translated slugs, missing translations and robots directives. Check that disabling sitemap removes stale references. Test an empty list and a subpath. Confirm that no private content appears in cards or discovery files. The [policy tests](../packages/ui-build/test/site.test.mjs) cover the preset decisions before route discovery. Run `pnpm verify:ssg` after the production build for the UI site checks.

References: [Google on noindex and crawler access](https://developers.google.com/search/docs/crawling-indexing/block-indexing) and [localized sitemap entries](https://developers.google.com/search/docs/specialty/international/localized-versions).
