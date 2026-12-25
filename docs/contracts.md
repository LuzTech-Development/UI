# Integration contracts

Proposed interfaces for the [migration](migration.md). These examples describe the intended API and are not yet installable.

## One site configuration

```ts
import { defineLocales } from '@luztech/ui/i18n';

export const site = {
    origin: 'https://product.example',
    name: 'Example',
    locales: defineLocales({
        supported: ['pt-BR', 'en-US'],
        fallback: 'pt-BR',
        storageKey: 'preferred-locale'
    }),
    title: { 'pt-BR': 'Início', 'en-US': 'Home' },
    description: {
        'pt-BR': 'Conheça o produto.',
        'en-US': 'Explore the product.'
    },
    themeColor: '#242424',
    backgroundColor: '#ffffff',
    icon: { source: './assets/product.svg', variants: ['color'] },
    install: { id: '/', scope: '/', startUrl: '/', display: 'standalone' }
} as const;
```

Validate the deployment origin and base path at build time. Expose only public values to the client. Allow installation to be disabled per site.

## Locale resolution

| HTML, Intl and hreflang | Route | Open Graph |
| ----------------------- | ----- | ---------- |
| pt-BR                   | pt-br | pt_BR      |
| en-US                   | en-us | en_US      |

Prefer an explicit URL, then a saved choice, then the first supported browser language and finally the site fallback. Accept previously stored lowercase tags. Handle unavailable storage. Static rendering uses route and configuration only. Preserve the English default of this site. Templates can default to Portuguese.

Validate dictionary keys and interpolation parameters across languages. Keep content local. Share component messages and Intl formatting helpers. Preserve base paths, trailing slash policy, safe query parameters and fragments when switching. Use explicit mappings for translated slugs. Never advertise missing translations. Support a single language without a switcher or prefix.

## Astro static pages

```astro
---
import { SiteHead } from '@luztech/ui/metadata/astro';
import { LanguageSwitcher } from '@luztech/ui/astro';
const { site, locale, page, alternates } = Astro.props;
---

<html lang={locale}>
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <SiteHead {site} {locale} {page} {alternates} />
    </head>
    <body>
        <LanguageSwitcher {locale} {alternates} />
        <main>
            <slot />
        </main>
    </body>
</html>
```

Use the same locale configuration for getStaticPaths and Astro routing. Keep root language links usable without JavaScript. Render canonical URLs without tracking parameters, reciprocal hreflang links, a valid x-default, localized Open Graph and Twitter cards. Allow article metadata and explicit editorial image overrides. Enable React islands only where needed.

## React and Vite

```ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { luztech } from '@luztech/ui-build/vite';
import { site } from './site.config';

export default defineConfig({
    plugins: [
        react(),
        luztech({ site, indexing: false, routing: 'preference' })
    ]
});
```

Test Vite and Vite+ separately. The plugin injects safe public metadata into initial HTML via transformIndexHtml. A single SPA shell has one crawler-visible preview. Distinct previews require separate HTML responses or prerendered routes.

Mount LocaleProvider with site.locales. Expose locale, setLocale, t and formatters through useLocale. Inject router bindings from the host. Update title and document language on navigation. Exclude login callbacks from automatic redirects. Never put session information, access tokens or private page data into social cards.

## Icon recipes

> [!WARNING]
> **LuzTech Wordmark** — Using a generated icon requires explicit written approval from LuzTech. Generating, previewing or downloading it does not grant permission.

> [!WARNING]
> **LuzTech Wordmark** — O uso do ícone gerado exige aprovação explícita e por escrito da LuzTech. Gerar, visualizar ou baixar o arquivo não concede essa autorização.

The [typed prototype](examples/icons.ts) models three mutually exclusive sources. Select a ready-made mark, supply a local file, or generate a Wordmark without adding a variant to the website.

```ts
const clean = defineIcon({ catalog: 'clean', variants: ['black'] });
const luztech = defineIcon({ catalog: 'name', variants: ['color-inverted'] });

const product = defineIcon({
    recipe: 'luztech-wordmark',
    text: 'Analytics',
    variants: ['color', 'color-inverted', 'white'],
    sizes: [64, 180, 192, 512]
});
```

Clean and LuzTech are explicit, unmodified catalog entries. Keep the existing IDs and URLs. Local files retain their own terms. Neither source triggers the generation warning. A Wordmark always warns, even when its text is “Clean” or “LuzTech”. Show the localized notice beside the preview and before export in the proposed playground. Emit a build warning even on cache hits. A warning allows evaluation and does not certify approval. See [licensing boundaries](licensing.md).

The proposed variant type combines black, white and color with an optional -inverted suffix. Each item selects one output. Both forms can coexist in one nonempty list. Preserve the published PNG layout by mapping color-inverted to inverted/color.png. Keep the existing catalog API compatible while migrating callers. Sizes 180 and 192 are local generation targets, with no assumption that remote files exist.

For Wordmarks, escape the label as SVG text, measure it against the available width and fit it using the bundled font. Convert text to paths with Inkscape, render a master PNG and use ImageMagick for masks and resizing. Cache by template, label, font, gradient, outputs and renderer versions. Generate only requested assets in a consumer-owned directory. Adding an entry to the website catalog is a separate editorial action.

Run `node --test docs/examples/icons.test.ts` with Node 24. Check inference and rejected inputs with `pnpm exec tsc --ignoreConfig --strict --noEmit --module nodenext --allowImportingTsExtensions docs/examples/icons.types.ts` using TypeScript 6.

## Adaptive favicons

In the LuzTech preset, `favicon: true` (the default when omitted) selects Clean even when the application icon is a Wordmark. The defaults are black for light tabs and white for dark tabs. Override only the fields that change. These settings leave the application icon, social cards and manifest alone. Keep the generic renderer brand-neutral.

```ts
faviconPlan(true); // Clean with both light and dark variants
faviconPlan({ icon: { catalog: 'name' } }); // LuzTech with the same contrast
faviconPlan({ icon: { source: './symbol.svg' } }); // local artwork
faviconPlan({ dark: 'color' }); // Clean, black on light tabs
faviconPlan(false); // no generated links
```

Pass the same options under `site.favicon`. The source needs no variants list. Choosing a Wordmark still triggers the approval warning. The [typed build plan](examples/favicon.ts) adds the requested variants to the render queue even if the general icon list omits them. Use the same descriptors in Astro SiteHead and Vite initial HTML. Set favicon to false to leave existing links untouched. Avoid duplicate tags when migrating a hand-written head.

```html
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link
    rel="icon"
    type="image/svg+xml"
    sizes="any"
    media="(prefers-color-scheme: light)"
    href="/favicon.svg" />
<link
    rel="icon"
    type="image/svg+xml"
    sizes="any"
    media="(prefers-color-scheme: dark)"
    href="/favicon-dark.svg" />
```

Use a black mark on light tabs and a white mark on dark tabs. Inverted variants change the alpha mask and require explicit selection. For a fixed-color image, preserve its artwork and use a contrasting backing. Keep a PNG with its own opaque backing as a fallback. Prefer a simple symbol at 16 and 32 pixels. Keep Apple touch and manifest icons self-contained.

Check both schemes in real browser tabs on load and after a preference change. Browser chrome may differ from the OS preference or the page theme. See [browser icon selection](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel#icon).

## Images, vendoring and installation

1. Accept a local file by default. For approved remote assets, discover variants through /icons.json. An explicit assets:update command writes URL, revision when available, SHA-256, MIME type, dimensions, license and destination into assets.lock.json. Review changes in a diff.
2. During dev and build, resolve only declared inputs. Reuse the hash cache or fetch from an allowed HTTPS host. Check redirects, file size, format, integrity and destination containment. Fail on mismatch without rewriting the lock. Preserve immutable copies of critical inputs for offline recovery.
3. Emit fingerprinted local URLs and a typed asset map. Use absolute URLs on the consumer origin for social images. Prefer an explicit page image, then a generated localized card, then a site fallback. Use local fonts with Satori and Sharp. Default to 1200 × 630 PNG with localized alt text and measured dimensions.
4. Generate site.webmanifest with stable app ID across locales, name, short_name, lang, scoped start_url, display and colors. Produce 192 and 512 PNGs, separate maskable variants, SVG and PNG favicons and a 180px Apple touch icon. Add theme-color and Apple title metadata. Serve over HTTPS.
5. Provide iOS share-menu instructions and show an Android install button only when supported. Keep service workers opt-in. Define cache lifetime, offline scope and logout behavior before enabling them. See [MDN installation guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## Acceptance tests

- Build and preview each fixture using packed packages. Inspect browser bundles for Node dependencies, unexpected branded resources and credentials.
- Test a subpath, translated slug, missing translation, invalid locale, blocked storage and keyboard-only navigation.
- Parse HTML with JavaScript disabled. Check duplicate tags, image sizes and MIME types. Verify missing files do not return the SPA shell.
- Compare cold and offline cached builds. Corrupt one cached file and check rejection. Confirm vendored assets cause no cross-origin browser requests.
- On iOS Safari and Android Chrome, add to home screen, launch, change language, sign in, sign out and reopen. Check icon crop, title, scope and callback behavior.
