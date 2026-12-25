# @luztech/ui

Neutral Astro and React controls, language tools and page metadata. The MIT package contains no logos, font files, official theme, build plugin or Node dependencies. Import the entry points you use. Astro and React are optional peers. No global stylesheet is required.

## Language configuration

```ts
import type { LocaleConfig } from '@luztech/ui/i18n';
import { localePaths } from '@luztech/ui/i18n/astro';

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

Use `resolveLocale(config, { pathname })` on the server. On the browser, `browserLocale(config)` checks an explicit URL prefix, the saved choice, browser languages and then the default. Lowercase saved values remain valid. Only redirect from a dedicated language landing page. Keep login callbacks and the router under host control.

Supply only translations that exist. The switcher renders normal links, omits the current locale, stores a choice on activation and preserves simple fragments. Supply `queryKeys` to allow individual public parameters. Never include credentials. For a single language use a one-item locales list and an unprefixed path. Use `staticPaths(config)` for a rest parameter named locale.

## Astro

```astro
---
import { SiteHead } from '@luztech/ui/metadata/astro';
import {
    LanguageSwitcher,
    Field,
    Button,
    InstallPrompt
} from '@luztech/ui/astro';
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
        <InstallPrompt {locale} />
    </body>
</html>
```

SiteHead renders initial title, description, canonical, language links and social tags. When used with @luztech/ui-build, the static adapter applies site policy and completes the emitted head. Pass only public data to the browser.

## React

```tsx
import { LocaleProvider, useLocale } from '@luztech/ui/i18n/react';
import { usePageMetadata } from '@luztech/ui/metadata/react';
import { Button, Field } from '@luztech/ui/react';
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

## Components and verification

Both adapters export Button, Card, Field, ErrorBox, LanguageSwitcher and InstallPrompt. Button defaults to a non-submitting button. Field connects the label, error message and existing description. InstallPrompt uses the native install event when available and shows share instructions on iOS. Omit it for sites without a manifest. No service worker is registered.

Use class names and slots or children to supply presentation. Import `@luztech/ui/tokens.css` to opt into neutral CSS variables and focus outlines inside a `data-ui` container.

From the workspace root run `pnpm test:ui` and `pnpm verify:ui`. The latter installs the packed archive into isolated consumers. To exercise the reference site run `pnpm build`, `pnpm verify:ssg`, `pnpm verify:dev`, `pnpm exec playwright install chromium` and `pnpm verify:browser`.
