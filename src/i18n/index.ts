import { pt } from './pt';
import { en } from './en';

import { preferences } from './preferences.mjs';
import { localizedPath, type Locale as Tag } from '@luztech-development/ui/i18n';
export type Locale = Lowercase<Tag>;
export const locales = preferences.locales.map(l => l.toLowerCase() as Locale);
export const defaultLocale = preferences.defaultLocale.toLowerCase() as Locale;
export const localePaths = Object.fromEntries(
    preferences.locales.map(l => [
        l.toLowerCase(),
        localizedPath({ ...preferences, trailingSlash: false }, l)
    ])
) as Record<Locale, string>;

export const dictionaries = { 'en-us': en, 'pt-br': pt } as const;

export type Dictionary = typeof en;
