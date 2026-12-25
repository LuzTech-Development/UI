export const locales = ['pt-BR', 'en-US'] as const;
export type Locale = (typeof locales)[number];
export interface LocaleConfig {
    locales: readonly Locale[];
    defaultLocale: Locale;
    storageKey?: string;
    detectBrowserLanguage?: boolean;
    prefixDefaultLocale?: boolean;
    trailingSlash?: boolean;
    base?: string;
    queryKeys?: readonly string[];
}
export type Alternates = Partial<Record<Locale, string>>;
export function parseLocale(
    value?: string | null,
    supported: readonly Locale[] = locales
) {
    const tag = value?.trim().toLowerCase();
    return supported.find(l => l.toLowerCase() === tag);
}
function trimSlashes(path: string) {
    let end = path.length;
    while (end > 0 && path[end - 1] === '/') end--;
    return path.slice(0, end);
}
function basePath(config: LocaleConfig) {
    const base = config.base ?? '/';
    if (!/^\/(?!\/)/.test(base) || /[?#\\]/.test(base) || base.includes('..'))
        throw Error('Invalid base');
    return trimSlashes(base) + '/';
}
function check(c: LocaleConfig) {
    if (
        !c.locales.includes(c.defaultLocale) ||
        new Set(c.locales).size !== c.locales.length ||
        c.locales.some(l => !locales.includes(l))
    )
        throw Error('Invalid locale configuration');
}
export function routeLocale(path: string, c: LocaleConfig) {
    check(c);
    const base = basePath(c);
    if (!path || (!path.startsWith(base) && path !== base.slice(0, -1)))
        return undefined;
    const prefix = parseLocale(
        path.slice(base.length).split('/')[0],
        c.locales
    );
    return (
        prefix ??
        (c.prefixDefaultLocale === false ? c.defaultLocale : undefined)
    );
}
export function resolveLocale(
    c: LocaleConfig,
    input: {
        pathname?: string;
        stored?: string | null;
        languages?: readonly string[];
    } = {}
) {
    const explicit = routeLocale(input.pathname ?? '', c);
    if (explicit) return explicit;
    const stored = parseLocale(input.stored, c.locales);
    if (stored) return stored;
    if (c.detectBrowserLanguage !== false)
        for (const language of input.languages ?? []) {
            const match = c.locales.find(
                l =>
                    l.slice(0, 2).toLowerCase() ===
                    language.split('-')[0].toLowerCase()
            );
            if (match) return match;
        }
    return c.defaultLocale;
}
export function browserLocale(c: LocaleConfig) {
    if (typeof window === 'undefined') return resolveLocale(c);
    let stored: string | null = null;
    try {
        stored = window.localStorage.getItem(
            c.storageKey ?? 'preferred-locale'
        );
    } catch {}
    return resolveLocale(c, {
        pathname: window.location.pathname,
        stored,
        languages: window.navigator.languages ?? [window.navigator.language]
    });
}
export function rememberLocale(locale: Locale, key = 'preferred-locale') {
    try {
        window.localStorage.setItem(key, locale.toLowerCase());
    } catch {}
}
export function localizedPath(c: LocaleConfig, locale: Locale, slug = '/') {
    check(c);
    if (
        !c.locales.includes(locale) ||
        !/^\/(?!\/)/.test(slug) ||
        /[?#\\]/.test(slug) ||
        slug.split('/').some(p => /^(\.|%2e){1,2}$/i.test(p))
    )
        throw Error('Invalid localized path');
    const prefix =
        c.locales.length > 1 &&
        (locale !== c.defaultLocale || c.prefixDefaultLocale !== false)
            ? locale.toLowerCase() + '/'
            : '';
    const path = trimSlashes(basePath(c) + prefix + slug.slice(1));
    const last = path.slice(path.lastIndexOf('/') + 1);
    const file = last.slice(0, -1).includes('.');
    return c.trailingSlash === false || file ? path || '/' : path + '/';
}
export function switchHref(
    href: string,
    current: URL,
    queryKeys: readonly string[] = []
) {
    const target = new URL(href, current);
    if (target.origin !== current.origin || target.pathname.startsWith('//'))
        throw Error('Expected local translation');
    for (const key of queryKeys)
        if (!target.searchParams.has(key))
            for (const value of current.searchParams.getAll(key))
                target.searchParams.append(key, value);
    if (!target.hash && /^#[\w.:-]+$/.test(current.hash))
        target.hash = current.hash;
    return target.pathname + target.search + target.hash;
}
export function formatters(locale: Locale) {
    return {
        number: (n: number, options?: Intl.NumberFormatOptions) =>
            new Intl.NumberFormat(locale, options).format(n),
        date: (date: Date | number, options?: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(locale, options).format(date)
    };
}
export type Messages = Readonly<Record<string, string>>;
export type Dictionaries = Partial<Record<Locale, Messages>>;
const slots = (s: string) =>
    [...new Set(Array.from(s.matchAll(/\{(\w+)\}/g), m => m[1]))].sort();
export function validateMessages(
    dictionaries: Dictionaries,
    required: readonly Locale[] = Object.keys(dictionaries) as Locale[]
) {
    const schema = (dict: Messages) =>
        JSON.stringify(
            Object.keys(dict)
                .sort()
                .map(key => [key, slots(dict[key])])
        );
    const first = dictionaries[required[0]];
    if (
        !first ||
        required.some(
            l => !dictionaries[l] || schema(first) !== schema(dictionaries[l]!)
        )
    )
        throw Error('Translation keys or parameters differ');
}
export function translate(
    dict: Messages,
    key: string,
    values: Record<string, string | number> = {}
) {
    if (!Object.hasOwn(dict, key)) throw Error('Missing translation: ' + key);
    return dict[key].replace(/\{(\w+)\}/g, (_, name: string) => {
        if (!Object.hasOwn(values, name))
            throw Error('Missing parameter: ' + name);
        return String(values[name]);
    });
}
export const labels = {
    'en-US': {
        language: 'Change language',
        install: 'Install app',
        ios: 'Open Share, then choose Add to Home Screen.'
    },
    'pt-BR': {
        language: 'Alterar idioma',
        install: 'Instalar aplicativo',
        ios: 'Abra o menu Compartilhar e escolha Adicionar à Tela de Início.'
    }
};
