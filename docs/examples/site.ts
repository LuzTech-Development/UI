// Proposed configuration surface. This fixture checks types and preset policy only.
import type { Favicon } from './favicon.ts';
import type { IconConfig } from './icons.ts';

export const application = () =>
    ({
        kind: 'application',
        indexing: false,
        sitemap: false,
        robots: true,
        cards: 'site'
    }) as const;
export const website = () =>
    ({
        kind: 'website',
        indexing: true,
        sitemap: true,
        robots: true,
        cards: 'page'
    }) as const;

type Locale = 'pt-BR' | 'en-US';
type Text = string | Record<Locale, string>;
type Feature<T> = boolean | T;
type Route = {
    path: `/${string}`;
    locale?: Locale;
    translationKey?: string;
    lastModified?: string;
    indexing?: boolean;
};
export type SiteConfig = {
    extends: ReturnType<typeof application> | ReturnType<typeof website>;
    name: string;
    origin: `https://${string}`;
    title?: Text;
    shortName?: string;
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
    icon?: IconConfig;
    favicon?: Favicon;
    openGraph?: Feature<{
        type?: 'website' | 'article';
        siteName?: string;
        image?: {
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
        icons?: { sizes?: readonly number[]; maskable?: boolean };
        apple?: { touchIcon?: number; capable?: boolean; title?: string };
    }>;
    assets?: Feature<{
        vendor?: boolean;
        catalog?: string;
        cache?: boolean;
        integrity?: boolean;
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

export function defineSite<const T extends SiteConfig>(config: T): T {
    return config;
}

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
