# From Typography to LuzTech UI

**Status: proposal.** The repository is now UI. The deployed site, package layout and current licenses remain in place. All three packages use the organization scope on [GitHub Packages](packages.md). See [licensing boundaries](licensing.md) and [integration contracts](contracts.md).

## Target workspace

Keep the Astro reference site and the libraries it documents in one pnpm workspace. The site should exercise the same public entry points that consumers use.

```text
apps/docs/                 Astro site at ui.luztech.dev.br
packages/ui/               @luztech-development/ui
  i18n/                    locale model, dictionaries, URL helpers
  i18n/{astro,react}/      static routes and provider bindings
  metadata/                descriptors shared by HTML renderers
  metadata/{astro,react}/  SiteHead and client navigation
  astro/                   unstyled Astro components
  react/                   unstyled React components
  tokens.css               neutral defaults and semantic variables
packages/ui-build/         @luztech-development/ui-build
  presets/                 application and website defaults
  discovery/               route inventory, sitemap and robots.txt
  assets/                  catalog, integrity checks and local copies
  images/                  social cards and application icons
  manifest/                install metadata and validation
  astro/                   Astro integration
  vite/                    Vite plugin
design/                    official theme, presets and brand sources
fixtures/                  clean Astro and React consumers
```

Start with two installable packages and a separately governed design directory. The color-only theme uses existing public MIT source and targets private GitHub Packages distribution. Registry visibility does not change source permissions. A consumer must be able to use the components with its own design and without fetching any LuzTech assets.

```ts
import { Button } from '@luztech-development/ui/react';
import { useLocale } from '@luztech-development/ui/i18n/react';
import { SiteHead } from '@luztech-development/ui/metadata/astro';
import { luztech } from '@luztech-development/ui-build/vite';
```

Use explicit ESM exports and types per entry, ship Astro source components, and preserve CSS side effects. Keep framework peers optional and avoid a root barrel that loads both. The build package consumes the platform-neutral metadata and locale helpers. UI never imports Node, Sharp or Satori. Distribute generic code publicly on GitHub Packages and keep the color theme private there.

## Migration sequence

Ship each stage independently. A stage is ready when its checks pass on a clean checkout. Keep the current production deployment until a preview matches it.

### 1. Stabilize the rename

- Update repository URLs in the website, package metadata and generated reference files. Keep the domain and existing English and Portuguese routes.
- Check repository bindings for Azure Static Web Apps, external badges, clone instructions and inbound links. Verify a preview and then the first main deployment.
- Record baseline status codes, redirects, canonical URLs, screenshots and representative asset hashes. Include the existing icon paths, ZIP, fonts, /icons.json, /llms.txt, /llms-full.txt, sitemap and localized 404 pages.

### 2. Introduce the workspace without changing public URLs

- Start by adding packages alongside the current site. Keep the root private and use a single lockfile. Pin the toolchain and keep root dev, build and check commands working.
- Move the site to apps/docs in a separate change. Update Astro aliases, Tailwind scanning, TypeScript references, staticwebapp.config.json, CI cache paths and the deployment output directory together.
- Audit scripts that derive paths from their own location. Cover SVG discovery, generated TypeScript, PNGs, ZIP, font copying, gradient previews, stale checks and cleanup. Retain one authoritative set of source files. Move brand sources only after the generators accept explicit input and output directories.
- Compare the deployed file tree with the baseline. Revert the move as a unit if a URL changes unintentionally.

### 3. Extract the smallest reusable surface

- Start from src/lib/i18n.ts, src/i18n and src/layouts/Layout.astro. Move locale parsing and metadata construction first. Keep dictionaries, editorial rules and language defaults in each site.
- Add Astro and React adapters. Test each from a packed tarball with the other framework absent. Test pure functions without a browser.
- Port the existing language toggle first. Follow with Field, ErrorBox, Card and Button when two consumers agree on behavior. Keep authentication, permissions, product status mapping and navigation local.
- Keep developer documentation in the package READMEs. Test both adapters and themes under fixtures/ui. The public reference site is for people working with the brand. Do not add a developer component gallery to it.

### 4. Add the build pipeline

- Implement [preset and discovery rules](site.md). Compare localized canonical links, sitemap shards and robots.txt with the baseline before switching generators.
- Implement [typed icon recipes](contracts.md#icon-recipes). Keep Clean and LuzTech as explicit sources. Compare generated Wordmarks against existing SVGs and PNGs before replacing any catalog inputs.
- Resolve declared assets from local sources in this repository. Consumers may use the published catalog with an integrity lock. Never depend on the previous deployment to build this site.
- Add social cards, touch icons and the manifest. Verify generated HTML without JavaScript, run offline with a populated cache and simulate corrupt input. See [acceptance tests](contracts.md#acceptance-tests).
- Review the package contents and license inventory before publishing a prerelease. Test local archives without credentials and verify registry installs using a read-only workflow token.

### 5. Adopt through templates and existing sites

| Pilot                | First change                                                  | Release check                                                                  |
| -------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Static-Page-Template | Bilingual Astro layout, sitemap, switcher and localized cards | Static HTML works without hydration or React                                   |
| API-Template         | React provider, Vite HTML plugin and install assets           | Login callback and standalone launch preserve the current origin               |
| UI documentation     | Consume workspace packages and local brand sources            | Existing download URLs and both languages still work                           |
| Blog                 | Share locale conversion and image rendering                   | Preserve RSS, translated slugs, per-post overrides and editorial licenses      |
| Other consumers      | Migrate one feature at a time                                 | Compare existing routes, screenshots and bundle sizes before removing old code |

Create a disposable app from each template and check for leftover demo identifiers. Test a single-language site with a different brand. Keep releases versioned, record breaking changes and retain the prior lockfile and assets for rollback. Remove legacy helpers only after parity checks. Keep internal repository inventories and deployment configuration in the consuming organization.
