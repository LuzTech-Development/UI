# @luztech-development/ui

This package is private. See the [GitHub Packages installation guide](https://github.com/LuzTech-Development/UI/blob/main/docs/packages.md) for scope mapping and authentication.

Fluent 2 Astro and React controls, language tools and page metadata. The MIT package contains no logos, font files, official theme, build plugin or Node dependencies. Import the entry points you use. Astro and React are optional peers. No global stylesheet is required.

## Language configuration

```ts
import type { LocaleConfig } from '@luztech-development/ui/i18n';
import { localePaths } from '@luztech-development/ui/i18n/astro';

export const config = {
    locales: ['en-US', 'pt-BR'],
    defaultLocale: 'en-US',
    base: '/docs/',
    storageKey: 'preferred-locale',
    trailingSlash: true
} as const satisfies LocaleConfig;

export const alternates = localePaths(config, {
    'en-US': '/about',
    'pt-BR': '/sobre'
});
```

Use `resolveLocale(config, { pathname })` on the server. On the browser, `browserLocale(config)` checks an explicit URL prefix, the saved choice, browser languages and then the default. With `prefixDefaultLocale: false`, an unprefixed path inside the configured base explicitly selects the default locale, even when another language is saved. Lowercase saved values remain valid. Only redirect from a dedicated language landing page. Keep login callbacks and the router under host control.

Supply only translations that exist. The switcher renders normal links, omits the current locale, stores a choice on activation and preserves simple fragments. Supply `queryKeys` to allow individual public parameters. Never include credentials. For a single language use a one-item locales list and an unprefixed path. Use `staticPaths(config)` for a rest parameter named locale.

## Astro

```astro
---
import { SiteHead } from '@luztech-development/ui/metadata/astro';
import {
    LanguageSwitcher,
    Field,
    Button,
    InstallPrompt
} from '@luztech-development/ui/astro';
import { config, alternates } from './locales';
const locale = 'en-US';
const site = { name: 'Example', origin: 'https://example.org' };
---

<html lang={locale}>
    <head>
        <SiteHead
            {site}
            {locale}
            {alternates}
            page={{ title: 'About', canonical: alternates[locale] }}
        />
    </head>
    <body>
        <LanguageSwitcher
            {locale}
            {alternates}
            storageKey={config.storageKey}
        />
        <Field id="email" label="Email" type="email" />
        <Button type="submit">Save</Button>
        <InstallPrompt {locale} variant="icon" />
    </body>
</html>
```

SiteHead renders initial title, description, canonical, language links and social tags. When used with @luztech-development/ui-build, the static adapter applies site policy and completes the emitted head. Set `site.openGraph` to `false` to omit Open Graph and Twitter cards. The build adapter also removes pre-existing social tags when disabled. Pass only public data to the browser.

## React

```tsx
import { LocaleProvider, useLocale } from '@luztech-development/ui/i18n/react';
import { usePageMetadata } from '@luztech-development/ui/metadata/react';
import { Button, Field } from '@luztech-development/ui/react';
import { config } from './locales';

const dictionaries = {
    'en-US': { save: 'Save', email: 'Email' },
    'pt-BR': { save: 'Salvar', email: 'E-mail' }
};

function Form() {
    const { locale, t } = useLocale();
    usePageMetadata(locale, t('save'));
    return (
        <form>
            <Field label={t('email')} type="email" />
            <Button type="submit">{t('save')}</Button>
        </form>
    );
}

export function App() {
    return (
        <LocaleProvider config={config} dictionaries={dictionaries}>
            <Form />
        </LocaleProvider>
    );
}
```

For a router, supply its current `locale` and a `navigate(locale)` callback. The provider never redirects by itself. The hook exposes `setLocale`, `t`, `format.date` and `format.number`. Dictionaries have flat string keys. Placeholder names such as `{name}` must agree across translations. Pass values with `t('welcome', { name })`.

## Fluent 2 controls

The public adapters use Microsoft [Fluent 2](https://fluent2.microsoft.design/), with web light and dark values generated from `@fluentui/tokens` and regular and filled paths from [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons). The controls share DOM behavior across Astro and React. They do not require a FluentProvider, CSS-in-JS runtime or a second framework. See [third-party notices](THIRD-PARTY.md).

Import `@luztech-development/ui/styles.css` once to style the controls. For Tailwind, declare `@layer theme, base, ui, components, utilities;` before the imports. To use only the CSS variables import `@luztech-development/ui/tokens.css`. Set `data-ui-theme="dark"` or `"light"` on a subtree to change its palette. The default is light. No official brand files or theme dependency ship in the public package.

Both adapters export the following controls. For Astro pages with only a few components, prefer individual imports such as `import Button from '@luztech-development/ui/astro/Button'` to avoid bundling scripts for unused controls.

| Controls                          | Behavior                                                                                                                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation, Tabs                  | Route links with aria-current or an interactive tablist with roving focus, arrow keys, Home and End. A vertical rail becomes a bottom bar below 768px.                                             |
| Modal                             | Native modal focus management, Escape, backdrop press and release, nested dialogs, scrollable content, visible actions, mobile safe areas and animated close.                                      |
| Button, IconButton, Icon          | Primary, secondary, outline, subtle, transparent and danger actions. Loading disables submission. Icon-only controls require a label. Use the typed IconName from `@luztech-development/ui/icons`. |
| Select, Field                     | Labeled native form controls. Select adds accent-insensitive search, option keywords and keyboard navigation with JavaScript. Field associates errors and descriptions.                            |
| Card, Badge, ErrorBox, MessageBar | Content grouping and status feedback. Pass semantic tones and keep business status mappings in the host.                                                                                           |
| Spinner, Skeleton                 | Loading indicators. Provide a localized label for the spinner.                                                                                                                                     |
| LanguageSwitcher, InstallPrompt   | Locale links, saved choices and capability-dependent installation. InstallPrompt defaults to text. Use `variant="icon"` in Astro or React for a localized icon button and iOS summary.             |

### React

```tsx
import { useState } from 'react';
import { Button, Modal, Select, Tabs } from '@luztech-development/ui/react';
import '@luztech-development/ui/styles.css';

export function Editor() {
    const [open, setOpen] = useState(false);
    const [city, setCity] = useState('sp');
    return (
        <>
            <Tabs
                label="Workspace"
                items={[
                    { id: 'home', label: 'Home', icon: 'home' },
                    { id: 'settings', label: 'Settings', icon: 'settings' }
                ]}>
                {id =>
                    id === 'settings' ? (
                        <Button
                            icon="edit"
                            appearance="primary"
                            onClick={() => setOpen(true)}>
                            Edit
                        </Button>
                    ) : (
                        <p>Home</p>
                    )
                }
            </Tabs>
            <Modal
                open={open}
                onClose={() => setOpen(false)}
                title="Location"
                columns={2}
                aside={<p>{city}</p>}
                mobile="drawer"
                footer={<Button onClick={() => setOpen(false)}>Done</Button>}>
                <Select
                    label="City"
                    name="city"
                    value={city}
                    onChange={setCity}
                    options={[
                        { value: 'sp', label: 'São Paulo' },
                        { value: 'rio', label: 'Rio de Janeiro' }
                    ]}
                />
            </Modal>
        </>
    );
}
```

Keep Modal mounted while `open` changes to animate its exit. Choose `mobile="fullscreen"` for long forms or `"center"` for compact confirmations. Keep the default drawer for short tasks. Pass `dismissible={false}` only with an explicit close action. The host owns unsaved-change confirmation. Use `layout="horizontal"` for inline tabs. Wrap standalone Navigation and its adjacent content in an element with `data-ui-shell`.

### Astro

```astro
---
import { Button, Modal, Select } from '@luztech-development/ui/astro';
import '@luztech-development/ui/styles.css';
---

<Button icon="settings" data-ui-open="settings">
    Settings
</Button>
<Modal id="settings" title="Settings" columns={2}>
    <Select
        id="place"
        name="place"
        label="City"
        placeholder="Choose a city"
        options={[
            { value: 'sp', label: 'São Paulo' },
            { value: 'rio', label: 'Rio de Janeiro' }
        ]}
    />
    <p slot="aside">Choose a delivery location.</p>
    <Button slot="footer" data-ui-close>
        Done
    </Button>
</Modal>
```

Astro Tabs takes an id and named slots matching the item IDs. Select emits native change events on its select element. Use `emptyText` for localized feedback, `defaultValue` for uncontrolled choices or `searchable={false}` for the native picker. Use unique, stable option values. If options change during search, the highlighted value follows reordering. If it disappears, choose another result before pressing Enter. The native select remains available without JavaScript.

### Editorial sites

Import `languageLinks` and `pagination` from `@luztech-development/ui/navigation` for data only. Keep the site's own cards, typography, link structure, inline icons and CSS. For existing language anchors with `data-locale`, call `bindLanguageLinks(document, { selector: '.language-switcher a[data-locale]' })` from `@luztech-development/ui/behaviors`. The delegated listener survives Astro swaps. Use `bindDisclosure(trigger, panel)` for a menu with Escape and focus restoration. Each binding returns a cleanup function. These imports never load a stylesheet.

### Motion and verification

Use `data-ui-motion` with fade, slide, scale, pulse or spin. The styles honor reduced motion. Use `reducedMotion()` from `@luztech-development/ui/motion` for custom transitions. Use `pnpm verify:controls` after installing Chromium for browser tests in the isolated fixture. It does not create routes on the reference website.

From the workspace root run `pnpm test:ui` and `pnpm verify:ui`. The latter installs the packed archive into isolated consumers. To exercise the reference site run `pnpm build`, `pnpm verify:ssg`, `pnpm verify:dev`, `pnpm exec playwright install chromium` and `pnpm verify:browser`.

### Fluent UI System Icons

Import individual SVG strings from `@luztech-development/ui/icons`. For example,
`import { Copy24Regular, ZoomIn24Filled } from '@luztech-development/ui/icons'`.
Names follow the upstream file in PascalCase with size and style. Locale and
direction folders add an uppercase suffix, such as `TextBold24RegularFR`.
Use named imports so unused glyphs disappear from production bundles. The
existing `icons` lookup and `IconName` retain the compact component palette.
