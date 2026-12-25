import type { Locale, Alternates } from './i18n.js';
export interface PageMetadata {
    title: string;
    description?: string;
    canonical?: string;
    image?: string;
    noIndex?: boolean;
    type?: 'website' | 'article';
}
export interface HeadProps {
    site: { origin: string; name: string; openGraph?: boolean | object };
    locale: Locale;
    page: PageMetadata;
    alternates?: Alternates;
}
export function canonicalURL(href: string, origin: string) {
    const url = new URL(href, origin);
    if (!['https:', 'http:'].includes(url.protocol))
        throw Error('Invalid canonical URL');
    url.hash = '';
    for (const key of [...url.searchParams.keys()])
        if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    return url.href;
}
export function describePage({
    site,
    locale,
    page,
    alternates = {}
}: HeadProps) {
    const canonical = page.canonical
        ? canonicalURL(page.canonical, site.origin)
        : undefined;
    const links = Object.entries(alternates).map(([hreflang, href]) => ({
        hreflang,
        href: canonicalURL(href, site.origin)
    }));
    return {
        ...page,
        canonical,
        links,
        locale: locale.replace('-', '_'),
        siteName: site.name,
        social: site.openGraph !== false,
        image:
            site.openGraph !== false && page.image
                ? new URL(page.image, canonical ?? site.origin).href
                : undefined
    };
}
