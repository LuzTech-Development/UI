import { localizedPath, type LocaleConfig, type Alternates } from './i18n.js';
export function localePaths(config: LocaleConfig, slugs?: Alternates) {
    const links: Alternates = {};
    for (const locale of config.locales) {
        const slug = slugs ? slugs[locale] : '/';
        if (slug !== undefined)
            links[locale] = localizedPath(config, locale, slug);
    }
    return links;
}
export function staticPaths(config: LocaleConfig) {
    return config.locales.map(locale => ({
        params: {
            locale:
                localizedPath(
                    { ...config, base: '/', trailingSlash: false },
                    locale
                ).slice(1) || undefined
        },
        props: { locale }
    }));
}
