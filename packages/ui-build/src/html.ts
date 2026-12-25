import { parse, type DefaultTreeAdapterMap } from 'parse5';
import {
    escape,
    languages,
    localized,
    options,
    type SiteConfig
} from './site.js';
import { translations, type Page } from './discovery.js';

type Element = DefaultTreeAdapterMap['element'];
const attr = (node: Element, key: string) =>
    node.attrs.find(a => a.name === key)?.value;
function key(node: Element) {
    if (node.tagName === 'title') return 'title';
    if (node.tagName === 'meta')
        return (
            'meta:' +
            (attr(node, 'property') ?? attr(node, 'name'))?.toLowerCase()
        );
    if (node.tagName === 'link') {
        const rel = attr(node, 'rel');
        if (rel !== 'alternate' || attr(node, 'hreflang')) return 'link:' + rel;
    }
    return '';
}

// Splice only owned head entries. Re-serializing the whole document can alter
// hydration data, inline scripts and CSP hashes.
export function documentInfo(html: string) {
    const doc = parse(html, { sourceCodeLocationInfo: true });
    const root = doc.childNodes.find(n => n.nodeName === 'html') as Element;
    const head = root.childNodes.find(n => n.nodeName === 'head') as Element;
    const end = head.sourceCodeLocation?.endTag?.startOffset;
    if (end === undefined)
        throw new Error('Expected an explicit </head> in site HTML');
    const nodes = head.childNodes.filter((n): n is Element => 'tagName' in n);
    const meta = (name: string) => nodes.find(n => key(n) === 'meta:' + name);
    const robots = nodes
        .filter(n => key(n) === 'meta:robots')
        .map(n => attr(n, 'content') ?? '')
        .join(',');
    const redirect = nodes.some(
        n => attr(n, 'http-equiv')?.toLowerCase() === 'refresh'
    );
    const title = nodes.find(n => n.tagName === 'title')?.childNodes[0];
    return {
        title: title && 'value' in title ? title.value : undefined,
        image: meta('og:image')?.attrs.find(a => a.name === 'content')?.value,
        description: meta('description')?.attrs.find(a => a.name === 'content')
            ?.value,
        noIndex: redirect || /\b(noindex|none)\b/i.test(robots),
        robots,
        inject(tags: string[], owned: Set<string>, locale: string) {
            const edits = nodes
                .filter(n => owned.has(key(n)))
                .map(n => ({ ...n.sourceCodeLocation!, value: '' }));
            const loc = root.sourceCodeLocation;
            const lang = loc?.attrs?.lang;
            if (lang)
                edits.push({ ...lang, value: 'lang="' + escape(locale) + '"' });
            else if (loc?.startTag)
                edits.push({
                    ...loc.startTag,
                    startOffset: loc.startTag.endOffset - 1,
                    endOffset: loc.startTag.endOffset - 1,
                    value: ' lang="' + escape(locale) + '"'
                });
            let result = html.slice(0, end) + tags.join('') + html.slice(end);
            for (const e of edits.sort(
                (a, b) => b.startOffset - a.startOffset
            )) {
                result =
                    result.slice(0, e.startOffset) +
                    e.value +
                    result.slice(e.endOffset);
            }
            return result;
        }
    };
}
export type DocumentInfo = ReturnType<typeof documentInfo>;
export function pageText(site: SiteConfig, p: Page, doc: DocumentInfo) {
    return {
        title:
            localized(p.title, p.locale) ??
            doc.title ??
            localized(site.title, p.locale) ??
            'LuzTech ' + site.name,
        description:
            localized(p.description, p.locale) ??
            doc.description ??
            localized(site.description, p.locale)
    };
}

export function render(
    site: SiteConfig,
    base: string,
    p: Page,
    pages: Page[],
    doc: DocumentInfo,
    links: Record<string, string>[],
    image: string | undefined
) {
    const tags: string[] = [];
    const owned = new Set<string>(['title', 'meta:robots', 'link:sitemap']);
    if (site.openGraph !== false) owned.add('meta:og:locale:alternate');
    const tag = (name: string, attrs: Record<string, string>) =>
        tags.push(
            '<' +
                name +
                Object.entries(attrs)
                    .map(([k, v]) => ' ' + k + '="' + escape(v) + '"')
                    .join('') +
                '>'
        );
    function meta(name: string, content?: string) {
        if (!content) return;
        owned.add('meta:' + name);
        tag('meta', {
            [name.startsWith('og:') ? 'property' : 'name']: name,
            content
        });
    }
    function link(
        rel: string,
        href: string,
        extra: Record<string, string> = {}
    ) {
        owned.add('link:' + rel);
        tag('link', { rel, href, ...extra });
    }
    const { title, description } = pageText(site, p, doc);
    tags.push('<title>' + escape(title) + '</title>');
    meta('title', title);
    meta('description', description);
    meta('author', site.author ?? 'LuzTech Development');
    meta(
        'robots',
        p.indexable
            ? doc.robots || 'index,follow,max-image-preview:large'
            : (site.indexing ?? site.extends.indexing) &&
                doc.noIndex &&
                /noindex/i.test(doc.robots)
              ? doc.robots
              : 'noindex,nofollow'
    );
    meta('theme-color', site.theme?.color);
    meta('color-scheme', site.theme?.colorScheme);
    if (site.canonical !== false && !p.error) link('canonical', p.url);
    const siblings = translations(site, p, pages);
    for (const t of siblings) link('alternate', t.url, { hreflang: t.locale });
    const fallback = siblings.find(
        t => t.locale === languages(site).defaultLocale
    );
    if (fallback) link('alternate', fallback.url, { hreflang: 'x-default' });
    for (const { rel, href, ...attrs } of links) link(rel, href, attrs);
    if (site.manifest !== false) {
        const apple = options(site.manifest).apple;
        const size = apple?.touchIcon ?? 180;
        link('manifest', base + 'site.webmanifest');
        link('apple-touch-icon', base + 'apple-touch-icon.png', {
            sizes: size + 'x' + size
        });
        meta(
            'apple-mobile-web-app-title',
            apple?.title ?? site.shortName ?? site.name
        );
        meta(
            'apple-mobile-web-app-capable',
            apple?.capable === false ? 'no' : 'yes'
        );
        meta('mobile-web-app-capable', apple?.capable === false ? 'no' : 'yes');
        meta('application-name', site.name);
    }
    if (site.openGraph !== false && !p.error) {
        const og = options(site.openGraph);
        meta('og:type', og.type ?? 'website');
        meta('og:site_name', og.siteName ?? site.name);
        meta('og:locale', p.locale.replace('-', '_'));
        for (const t of siblings)
            if (t.locale !== p.locale)
                meta('og:locale:alternate', t.locale.replace('-', '_'));
        meta('twitter:card', og.twitter?.card ?? 'summary_large_image');
        for (const channel of ['og:', 'twitter:']) {
            meta(channel + 'title', title);
            meta(channel + 'description', description);
            meta(channel + 'url', p.url);
            meta(channel + 'image', image);
            if (image)
                meta(
                    channel + 'image:alt',
                    localized(og.image?.alt, p.locale) ?? title
                );
        }
        if (image) {
            if (image.startsWith('https:')) meta('og:image:secure_url', image);
            if (/\.png$/i.test(image)) meta('og:image:type', 'image/png');
            meta('og:image:width', String(og.image?.width ?? 1200));
            meta('og:image:height', String(og.image?.height ?? 630));
        }
    }
    return doc.inject(tags, owned, p.locale);
}
