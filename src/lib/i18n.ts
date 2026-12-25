import { dictionaries, localePaths, type Locale } from '@/i18n';
export function t(locale: Locale) {
    return dictionaries[locale];
}
export function localePrefix(locale: Locale) {
    return localePaths[locale];
}
export function otherLocale(locale: Locale): Locale {
    return locale === 'en-us' ? 'pt-br' : 'en-us';
}
