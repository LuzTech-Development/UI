import { readdir } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { buildIcons } from './images.js';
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
    await state.commit(outputs);
    return [...outputs.keys()].map(file => relative(dir, file));
}

export async function prepare(
    site: SiteConfig,
    config: BuildOptions,
    inputs: Map<string, string>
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
            indexing:
                previous?.indexing === false
                    ? false
                    : (route.indexing ?? previous?.indexing)
        });
    }
    const docs = [];
    for (const [file, html] of inputs) {
        const path = normalize(site, '/' + file.split(sep).join('/'));
        if (!resolve(dir, file).startsWith(dir + sep))
            throw new Error('Invalid HTML input');
        const info = documentInfo(html);
        const route: Route = {
            path: path as Route['path'],
            ...routes.get(path)
        };
        if (info.noIndex) route.indexing = false;
        if (info.canonical && !route.canonical)
            route.canonical = info.canonical;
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
        emit(file, content);
    }
    await vendor(site, root, base, emit);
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
    const social = socialImages(site, root, dir, base, emit);
    for (const { file, path, info } of docs) {
        const p = inventory.get(path)!;
        const image = await social(p, info);
        emit(
            file,
            render(site, base, p, groups.get(p.group)!, info, links, image)
        );
    }
    return outputs;
}
