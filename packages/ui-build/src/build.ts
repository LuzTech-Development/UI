import { readdir } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { buildIcons } from './images.js';
import { faviconPlan } from './favicon.js';
import {
    defineSite,
    discoveryPlan,
    localized,
    languages,
    options,
    type SiteConfig,
    type Route
} from './site.js';
import { page, normalize, discovery } from './discovery.js';
import { documentInfo, render } from './html.js';
import { outputState } from './outputs.js';
import { socialImages } from './social.js';
import { vendor } from './assets.js';

export interface BuildOptions {
    root?: string;
    outDir: string;
    base?: string;
    htmlFiles?: string[];
}
export async function buildSite(site: SiteConfig, config: BuildOptions) {
    const root = resolve(config.root ?? process.cwd());
    const dir = resolve(root, config.outDir);
    const state = await outputState(root, dir);
    const files =
        config.htmlFiles ??
        (await readdir(dir, { recursive: true }))
            .filter(
                f =>
                    f.endsWith('.html') &&
                    !f.split(sep).includes('node_modules')
            )
            .sort();
    const inputs = new Map<string, string>();
    for (const file of files) inputs.set(file, await state.input(file));
    const outputs = await prepare(site, config, inputs);
    if (
        discoveryPlan(site).sitemap &&
        !outputs.has(resolve(dir, 'sitemap-index.xml'))
    )
        console.warn('[ui-build] No eligible URLs. Skipping sitemap.');
    await state.commit(outputs);
    return [...outputs.keys()].map(file => relative(dir, file));
}

export async function prepare(
    site: SiteConfig,
    config: BuildOptions,
    inputs: Map<string, string>,
    observed?: Map<
        string,
        Pick<ReturnType<typeof documentInfo>, 'lang' | 'canonical' | 'noIndex'>
    >
) {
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
    const routes = new Map<string, Route>();
    const extra = options(site.sitemap).routes;
    for (const route of [
        ...(site.routes ?? []),
        ...(typeof extra === 'function' ? await extra() : (extra ?? []))
    ]) {
        const path = normalize(site, route.path);
        const previous = routes.get(path);
        routes.set(path, {
            ...previous,
            ...route,
            public:
                previous?.public === false
                    ? false
                    : (route.public ?? previous?.public),
            indexing:
                previous?.indexing === false
                    ? false
                    : (route.indexing ?? previous?.indexing)
        });
    }
    const docs = [];
    const metadata = new Map(observed);
    for (const [file, html] of inputs) {
        const info = documentInfo(html);
        const path = normalize(site, '/' + file.split(sep).join('/'));
        if (!resolve(dir, file).startsWith(dir + sep))
            throw new Error('Invalid HTML input');
        metadata.set(file, info);
        docs.push({ file, info, path });
    }
    for (const [file, info] of metadata) {
        const path = normalize(site, '/' + file.split(sep).join('/'));
        const route: Route = {
            path: path as Route['path'],
            ...routes.get(path)
        };
        if (site.i18n === false && !route.locale) {
            const lang = info.lang?.toLowerCase().split('-')[0];
            route.locale =
                lang === 'en' ? 'en-US' : lang === 'pt' ? 'pt-BR' : site.locale;
        }
        if (info.noIndex) route.indexing = false;
        if (info.canonical && !route.canonical)
            route.canonical = info.canonical;
        routes.set(path, route);
    }
    const inventory = new Map(
        Array.from(routes, ([path, r]) => [path, page(site, r, base)])
    );
    const pages = [...inventory.values()];
    const groups = Map.groupBy(pages, p => p.group);
    const discoveryFiles = discovery(site, pages, base, groups);
    for (const [file, content] of discoveryFiles) {
        emit(file, content);
    }
    await vendor(site, root, base, emit);
    const fav = faviconPlan(site.favicon, base);
    const icons = await buildIcons(site, root, emit, fav);
    if (icons) {
        const cfg = options(site.manifest);
        const locale =
            site.i18n === false
                ? (site.locale ??
                  inventory.get('/')?.locale ??
                  pages[0]?.locale ??
                  languages(site).defaultLocale)
                : languages(site).defaultLocale;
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
    const social = socialImages(site, root, dir, base, emit);
    for (const { file, path, info } of docs) {
        const p = inventory.get(path)!;
        const image = await social(p, info);
        emit(
            file,
            render(site, base, p, groups.get(p.group)!, info, links, image)
        );
    }
    for (const {
        file,
        info: { noIndex, canonical, lang }
    } of docs)
        observed?.set(file, { noIndex, canonical, lang });
    return outputs;
}
