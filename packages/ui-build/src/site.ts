import type { application, website } from './presets.js';
import type { Favicon } from './favicon.js';
import type { IconConfig, IconSize, IconVariant } from './icons.js';
import type { Locale } from '@luztech-development/ui/i18n';
export type { Locale };
export type Text = string | Record<Locale, string>;
type Feature<T> = boolean | T;
export type Route = {
    path: `/${string}`;
    locale?: Locale;
    public?: boolean;
    translationKey?: string;
    canonical?: string;
    title?: Text;
    description?: Text;
    image?: string;
    lastModified?: string;
    indexing?: boolean;
};
export type SiteConfig = {
    extends: ReturnType<typeof application> | ReturnType<typeof website>;
    name: string;
    origin: `https://${string}`;
    title?: Text;
    shortName?: string;
    locale?: Locale;
    author?: string;
    description?: Text;
    i18n?: Feature<{
        locales?: readonly [Locale, ...Locale[]];
        defaultLocale?: Locale;
        storageKey?: string;
        detectBrowserLanguage?: boolean;
        prefixDefaultLocale?: boolean;
        trailingSlash?: boolean;
    }>;
    theme?: {
        color?: string;
        background?: string;
        colorScheme?: 'light' | 'dark' | 'light dark';
    };
    indexing?: boolean;
    canonical?: boolean;
    alternateLanguages?: boolean;
    icon?: IconConfig | false;
    routes?: readonly Route[];
    favicon?: Favicon;
    openGraph?: Feature<{
        type?: 'website' | 'article';
        siteName?: string;
        image?: {
            source?: Text;
            recipe?: 'luztech-social-card';
            width?: number;
            height?: number;
            alt?: Text;
        };
        twitter?: { card?: 'summary' | 'summary_large_image' };
    }>;
    manifest?: Feature<{
        id?: string;
        startUrl?: string;
        scope?: string;
        display?: 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser';
        orientation?: 'any' | 'portrait' | 'landscape';
        icons?: {
            variant?: IconVariant;
            sizes?: readonly number[];
            maskable?: boolean;
        };
        apple?: { touchIcon?: number; capable?: boolean; title?: string };
    }>;
    assets?: Feature<{
        icons?: Record<
            string,
            {
                catalog: string;
                variants: readonly [IconVariant, ...IconVariant[]];
                sizes: readonly [IconSize, ...IconSize[]];
            }
        >;
        directory?: string;
        lock?: string;
        vendor?: boolean;
        catalog?: string;
        cache?: boolean;
        integrity?: true;
        output?: string;
    }>;
    sitemap?: Feature<{
        exclude?: readonly string[];
        includeAlternates?: boolean;
        lastModified?: 'content' | false;
        routes?: readonly Route[] | (() => Promise<readonly Route[]>);
    }>;
    robots?: Feature<{
        rules?: readonly {
            userAgent: string;
            allow?: string | readonly string[];
            disallow?: readonly string[];
        }[];
    }>;
};

export function discoveryPlan(site: SiteConfig) {
    const indexing = site.indexing ?? site.extends.indexing;
    const sitemap =
        indexing &&
        (site.sitemap === undefined
            ? site.extends.sitemap
            : site.sitemap !== false);
    const robots =
        site.robots === undefined ? site.extends.robots : site.robots !== false;
    return {
        meta: indexing ? 'index, follow' : 'noindex, nofollow',
        sitemap,
        robots,
        sitemapDirective:
            robots && sitemap
                ? new URL('/sitemap-index.xml', site.origin).href
                : undefined
    };
}

export function defineSite<const T extends SiteConfig>(config: T): T {
    const origin = new URL(config.origin);
    if (
        origin.protocol !== 'https:' ||
        origin.href !== origin.origin + '/' ||
        !config.name.trim()
    )
        throw new Error(
            'Expected a site name and HTTPS origin without a path or credentials'
        );
    if (
        config.assets &&
        typeof config.assets === 'object' &&
        config.assets.integrity !== undefined &&
        config.assets.integrity !== true
    )
        throw new Error('Remote asset integrity is required');
    const { locales, defaultLocale } = languages(config);
    if (
        !locales.includes(defaultLocale) ||
        new Set(locales).size !== locales.length
    )
        throw new Error('Invalid locale configuration');
    if (!(config.indexing ?? config.extends.indexing) && config.sitemap)
        console.warn('Ignoring sitemap because indexing is disabled');
    return config;
}

export function options<T>(setting: boolean | T | undefined): Partial<T> {
    return typeof setting === 'object' && setting ? setting : {};
}
// Shared host/runtime contract. Build tools never read navigator or storage.
export function resolveI18n(site: SiteConfig) {
    if (site.i18n === false) return false;
    const cfg = options(site.i18n);
    return {
        ...languages(site),
        storageKey: cfg.storageKey ?? 'preferred-locale',
        detectBrowserLanguage: cfg.detectBrowserLanguage ?? true,
        prefixDefaultLocale: cfg.prefixDefaultLocale ?? true,
        trailingSlash: cfg.trailingSlash ?? true
    };
}
export function languages(site: SiteConfig) {
    const config = options(site.i18n);
    const locales: readonly Locale[] =
        site.i18n === false
            ? [site.locale ?? 'pt-BR']
            : (config.locales ?? ['pt-BR', 'en-US']);
    return { locales, defaultLocale: config.defaultLocale ?? locales[0] };
}
export function localized(value: Text | undefined, locale: Locale) {
    return typeof value === 'string' ? value : value?.[locale];
}
export const escape = (text: string) =>
    text
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll("'", '&#39;');
