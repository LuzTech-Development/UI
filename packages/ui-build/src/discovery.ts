import { matchesGlob } from 'node:path';
import {
    discoveryPlan,
    escape,
    languages,
    options,
    type Route,
    type SiteConfig
} from './site.js';

export function normalize(site: SiteConfig, path: string) {
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\'))
        throw new Error('Invalid route: ' + path);
    const url = new URL(path, site.origin);
    let p = url.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '');
    if (!p) return '/';
    if (options(site.i18n).trailingSlash !== false && !/\.[^/]+$/.test(p))
        p += '/';
    return p;
}

export function page(site: SiteConfig, route: Route, base: string) {
    const path = normalize(site, route.path);
    const { locales, defaultLocale } = languages(site);
    const prefix =
        site.i18n === false
            ? undefined
            : locales.find(l => l.toLowerCase() === path.split('/')[1]);
    const locale = route.locale ?? prefix ?? defaultLocale;
    const slug = prefix ? path.slice(prefix.length + 1) || '/' : path;
    const group =
        route.translationKey ??
        (prefix || options(site.i18n).prefixDefaultLocale === false
            ? slug
            : 'neutral:' + path);
    const error = /^\/(404|500)(\.html)?\/?$/.test(slug);
    const discoverable =
        route.public ?? (site.extends.kind === 'website' || slug === '/');
    const indexable =
        discoverable &&
        (site.indexing ?? site.extends.indexing) &&
        route.indexing !== false &&
        !error;
    const exclude = options(site.sitemap).exclude ?? [];
    const url = new URL(base + path.slice(1), site.origin).href;
    const canonical = new URL(route.canonical ?? url, url);
    if (!['https:', 'http:'].includes(canonical.protocol))
        throw new Error('Invalid canonical URL');
    canonical.hash = '';
    for (const key of [...canonical.searchParams.keys()])
        if (/^(utm_|fbclid$|gclid$)/i.test(key))
            canonical.searchParams.delete(key);
    const alias = canonical.href !== url;
    const listed =
        indexable &&
        !alias &&
        !exclude.some(glob =>
            [path, slug].some(
                p =>
                    matchesGlob(p, glob) ||
                    matchesGlob(p.replace(/\/$/, '') || '/', glob)
            )
        );
    return {
        discoverable,
        canonicalUrl: canonical.href,
        alias,
        ...route,
        path,
        locale,
        slug,
        url,
        group,
        indexable,
        listed,
        error
    };
}
export type Page = ReturnType<typeof page>;

export function translations(
    site: SiteConfig,
    p: Page,
    pages: Page[],
    xml = false
) {
    if (
        site.i18n === false ||
        site.alternateLanguages === false ||
        !p.discoverable ||
        p.error ||
        p.alias ||
        (xml && options(site.sitemap).includeAlternates === false)
    )
        return [];
    const siblings = pages.filter(
        other =>
            other.group === p.group &&
            other.discoverable &&
            !other.alias &&
            (!xml || other.listed) &&
            other.indexable === p.indexable
    );
    if (siblings.length < 2) return [];
    const seen = new Set<string>();
    for (const s of siblings) {
        if (seen.has(s.locale))
            throw new Error(
                'Duplicate translation for ' + s.group + ' ' + s.locale
            );
        seen.add(s.locale);
    }
    return siblings;
}

export function discovery(
    site: SiteConfig,
    pages: Page[],
    base: string,
    groups: Map<string, Page[]>
) {
    const policy = discoveryPlan(site);
    const listed = policy.sitemap ? pages.filter(p => p.listed) : [];
    const files = new Map<string, string>();
    const absolute = (file: string) => new URL(base + file, site.origin).href;
    const header = '<?xml version="1.0" encoding="UTF-8"?>\n';
    const namespace = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
    if (listed.length) {
        const shards: string[] = [];
        for (let i = 0; i < listed.length; i += 10000) {
            const name = 'sitemap-' + shards.length + '.xml';
            const entries = listed.slice(i, i + 10000).map(p => {
                const links = translations(site, p, groups.get(p.group)!, true)
                    .map(
                        t =>
                            '<xhtml:link rel="alternate" hreflang="' +
                            t.locale +
                            '" href="' +
                            escape(t.url) +
                            '"/>'
                    )
                    .join('');
                const modified =
                    options(site.sitemap).lastModified === 'content' &&
                    p.lastModified
                        ? '<lastmod>' +
                          new Date(p.lastModified).toISOString() +
                          '</lastmod>'
                        : '';
                return (
                    '<url><loc>' +
                    escape(p.url) +
                    '</loc>' +
                    modified +
                    links +
                    '</url>'
                );
            });
            files.set(
                name,
                header +
                    '<urlset ' +
                    namespace +
                    ' xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
                    entries.join('\n') +
                    '\n</urlset>'
            );
            shards.push(
                '<sitemap><loc>' + escape(absolute(name)) + '</loc></sitemap>'
            );
        }
        files.set(
            'sitemap-index.xml',
            header +
                '<sitemapindex ' +
                namespace +
                '>' +
                shards.join('') +
                '</sitemapindex>'
        );
    }
    if (policy.robots) {
        const rules = options(site.robots).rules ?? [
            { userAgent: '*', allow: '/' }
        ];
        const lines = rules.map(r =>
            [
                'User-agent: ' + r.userAgent,
                ...[r.allow ?? []].flat().map(v => 'Allow: ' + v),
                ...(r.disallow ?? []).map(v => 'Disallow: ' + v)
            ].join('\n')
        );
        if (listed.length)
            lines.push('Sitemap: ' + absolute('sitemap-index.xml'));
        files.set('robots.txt', lines.join('\n\n') + '\n');
    }
    return files;
}
