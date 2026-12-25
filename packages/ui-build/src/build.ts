import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
import { buildIcons, card } from './images.js';
import { faviconPlan } from './favicon.js';
import {
    defineSite,
    localized,
    languages,
    options,
    type SiteConfig,
    type Route
} from './site.js';
import { page, normalize, discovery } from './discovery.js';
import { documentInfo, pageText, render } from './html.js';
import { hash } from './assets.js';

export interface BuildOptions {
    root?: string;
    outDir: string;
    base?: string;
    htmlFiles?: string[];
}
export async function buildSite(site: SiteConfig, config: BuildOptions) {
    defineSite(site);
    const root = resolve(config.root ?? process.cwd());
    const dir = resolve(root, config.outDir);
    const base = (config.base ?? '/').replace(/\/*$/, '/');
    if (!/^\/(?!\/)/.test(base) || base.includes('..'))
        throw new Error('Expected an absolute base pathname');
    const outputs = new Map<string, Buffer | string>();
    function emit(file: string, data: Buffer | string) {
        const resolved = resolve(dir, file);
        if (!resolved.startsWith(dir + sep) || file.split('/').includes('..'))
            throw new Error('Invalid output: ' + file);
        if (outputs.has(resolved))
            throw new Error('Duplicate generated file: ' + file);
        outputs.set(resolved, data);
    }
    const files =
        config.htmlFiles ??
        (await readdir(dir, { recursive: true }))
            .filter(f => f.endsWith('.html'))
            .sort();
    const routes = new Map<string, Route>();
    const extra = options(site.sitemap).routes;
    for (const route of [
        ...(site.routes ?? []),
        ...(typeof extra === 'function' ? await extra() : (extra ?? []))
    ]) {
        routes.set(normalize(site, route.path), route);
    }
    const docs = [];
    for (const file of files) {
        const path = normalize(site, '/' + file.split(sep).join('/'));
        if (!resolve(dir, file).startsWith(dir + sep))
            throw new Error('Invalid HTML input');
        const info = documentInfo(await readFile(resolve(dir, file), 'utf8'));
        const route: Route = {
            path: path as Route['path'],
            ...routes.get(path)
        };
        if (info.noIndex) route.indexing = false;
        if (info.image && !route.image) route.image = info.image;
        routes.set(path, route);
        docs.push({ file, info, path });
    }
    const inventory = new Map(
        Array.from(routes, ([path, r]) => [path, page(site, r, base)])
    );
    const pages = [...inventory.values()];
    const groups = Map.groupBy(pages, p => p.group);
    const discoveryFiles = discovery(site, pages, base, groups);
    for (const [file, content] of discoveryFiles) {
        if (await stat(resolve(dir, file)).catch(() => false))
            throw new Error(
                'Output collision: ' +
                    file +
                    '. Disable the other generator or clean the build directory.'
            );
        emit(file, content);
    }
    const fav = faviconPlan(site.favicon, base);
    const icons = await buildIcons(site, root, emit, fav);
    if (icons) {
        const cfg = options(site.manifest);
        const locale = languages(site).defaultLocale;
        const scope = cfg.scope ?? base;
        const start = cfg.startUrl ?? base;
        const scopeUrl = new URL(scope, site.origin);
        const startUrl = new URL(start, site.origin);
        if (
            scopeUrl.origin !== new URL(site.origin).origin ||
            startUrl.origin !== scopeUrl.origin ||
            !startUrl.pathname.startsWith(scopeUrl.pathname)
        )
            throw new Error(
                'Manifest start_url must be within the same-origin scope'
            );
        emit(
            'site.webmanifest',
            JSON.stringify(
                {
                    id: cfg.id ?? base,
                    name:
                        localized(site.title, locale) ?? 'LuzTech ' + site.name,
                    short_name: site.shortName ?? site.name,
                    lang: locale,
                    description: localized(site.description, locale),
                    scope,
                    start_url: start,
                    display: cfg.display ?? 'standalone',
                    orientation: cfg.orientation ?? 'any',
                    theme_color: site.theme?.color ?? '#131b24',
                    background_color: site.theme?.background ?? '#ffffff',
                    icons
                },
                null,
                2
            )
        );
    }
    const links: Record<string, string>[] = fav.map(f => f.link);
    if (discoveryFiles.has('sitemap-index.xml'))
        links.push({ rel: 'sitemap', href: base + 'sitemap-index.xml' });
    const og = options(site.openGraph).image;
    for (const { file, path, info } of docs) {
        const p = inventory.get(path)!;
        let image: string | undefined;
        if (site.openGraph !== false && !p.error) {
            const explicit = p.image ?? localized(og?.source, p.locale);
            if (explicit) {
                const url = new URL(explicit, new URL(base, site.origin));
                if (url.protocol !== 'https:')
                    throw new Error('Social image URL must use HTTPS');
                image = url.href;
            } else {
                const title =
                    site.extends.cards === 'site'
                        ? (localized(site.title, p.locale) ??
                          'LuzTech ' + site.name)
                        : pageText(site, p, info).title;
                const name = 'og/' + hash(title).slice(0, 16) + '.png';
                if (!outputs.has(resolve(dir, name)))
                    emit(
                        name,
                        await card(
                            site,
                            root,
                            title,
                            og?.width ?? 1200,
                            og?.height ?? 630
                        )
                    );
                image = new URL(base + name, site.origin).href;
            }
        }
        emit(
            file,
            render(site, base, p, groups.get(p.group)!, info, links, image)
        );
    }
    for (const [file, data] of outputs) {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, data);
    }
    return [...outputs.keys()].map(file => relative(dir, file));
}
