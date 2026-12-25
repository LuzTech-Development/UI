# Licensing boundaries for LuzTech UI

**Proposal for future packages.** This document does not grant permissions or change existing licenses. Today, consult the [MIT license](../LICENSE), [brand notice](../TRADEMARKS.md) and [Space Grotesk license](../assets/fonts/OFL.txt). The current notice includes specific permitted uses, including direct use of unmodified SVG sources from icons/. Preserve those permissions in documentation.

## What a consumer should be able to do

Build a product using the same keyboard interactions, accessibility behavior, locale helpers and image-generation algorithms. Supply an independent stylesheet, logo, fonts and palette. A default installation must render usable neutral controls without importing the official theme.

For example, the React Button owns focus handling, disabled state and accessible markup. A consumer maps semantic variables to its own values. The official appearance lives in a separate stylesheet selected by the documentation site. Do not embed the official palette, logo, gradient preset or font data in component defaults, test snapshots or inline SVGs distributed with the generic package.

## Generated Wordmarks

The proposed [Wordmark recipe](contracts.md#icon-recipes) must warn that use of each generated icon requires explicit written approval from LuzTech. The generator cannot issue approval. Keep the unmodified Clean and LuzTech marks available under the existing brand notice. This distinction applies to new generated output and leaves existing catalog permissions intact.

## Proposed file boundaries

| Material                                                                              | Governing terms                                  | Distribution                                                  |
| ------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| Original generic logic, unstyled components, neutral styles, adapters and build tools | MIT after provenance review                      | Include MIT copyright and permission notice in each package   |
| Theme interface, token names and neutral examples                                     | MIT                                              | Ship with UI so external themes work independently            |
| New official theme CSS, specific design token values and branded component skins      | Proposed separate design terms, pending approval | Keep outside MIT tarballs. Review before publishing new files |
| Existing logos, icons, identity outputs and branded gradient presets                  | Existing brand notice and applicable rights      | Keep notices with the catalog and downloads                   |
| Space Grotesk                                                                         | SIL OFL 1.1                                      | Retain copyright and license with redistributed font files    |
| Other fonts, dependencies, photographs and editorial material                         | Each upstream license                            | Record provenance and redistribution rights individually      |

## Decisions before adding a design license

1. Inventory existing files and contributions. Preserve grants already made under MIT. Moving existing code into a new directory does not withdraw prior permissions. Separate new original visual work from reused code.
2. Obtain rights-holder review of a prospective LICENSE-design. Define exactly which files it covers and how local evaluation, contributions, examples, production use, redistribution and permission requests work.
3. Decide which compiled assets official sites may publish, cache and vendor. Document permissions for downstream builds, CDN delivery and the browser copies those builds produce. Keep existing brand exceptions explicit.
4. Publish a path-to-license map and per-directory notices with the approved terms. Update both language versions of the site, download metadata and examples in the same change. Describe restricted materials as source-available only where the terms actually permit access.
5. Avoid promising exclusivity over common visual conventions or banning independent implementations via MIT. Brand identification and reuse of specific copyrighted files are separate questions. Seek legal review before applying new restrictions.

## Release checks

- Use a package files allowlist. Inspect the actual pnpm pack tarballs, including generated CSS, source maps, examples and embedded data. Fail CI on unexpected branded files or missing notices.
- Install each tarball into a clean consumer. Block network access after installation and verify that a custom theme works without downloading official assets.
- Record the source, version, license and attribution of each vendored asset alongside its hash. Generating a PNG or copying an SVG does not change its licensing terms.
- If a release accidentally includes restricted material, stop promotion, correct the package and document the affected versions. Do not assume removing a registry version removes previously downloaded copies.

Reference texts: [MIT](https://opensource.org/license/mit) and [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/).
