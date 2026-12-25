import { useEffect } from 'react';
import type { Locale } from './i18n.js';
export function usePageMetadata(locale: Locale, title: string) {
    useEffect(() => {
        document.documentElement.lang = locale;
        document.title = title;
    }, [locale, title]);
}
