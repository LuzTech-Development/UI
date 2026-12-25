import {
    createContext,
    useContext,
    useEffect,
    useState,
    useMemo,
    type ReactNode
} from 'react';
import {
    browserLocale,
    formatters,
    rememberLocale,
    translate,
    validateMessages,
    type Dictionaries,
    type Locale,
    type LocaleConfig
} from './i18n.js';
type State = {
    locale: Locale;
    setLocale: (locale: Locale) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
    format: ReturnType<typeof formatters>;
};
const Context = createContext<State | null>(null);
interface Props {
    config: LocaleConfig;
    dictionaries: Dictionaries;
    children: ReactNode;
    locale?: Locale;
    navigate?: (locale: Locale) => void;
}
export function LocaleProvider({
    config,
    dictionaries,
    children,
    locale: controlled,
    navigate
}: Props) {
    useMemo(
        () => validateMessages(dictionaries, config.locales),
        [dictionaries, config.locales]
    );
    const [current, setCurrent] = useState(config.defaultLocale);
    const locale = controlled ?? current;
    if (!config.locales.includes(locale)) throw Error('Unsupported locale');
    useEffect(() => {
        if (!controlled) setCurrent(browserLocale(config));
    }, [
        controlled,
        config.base,
        config.prefixDefaultLocale,
        config.defaultLocale,
        config.storageKey,
        config.detectBrowserLanguage,
        config.locales.join()
    ]);
    useEffect(() => {
        document.documentElement.lang = locale;
    }, [locale]);
    function setLocale(next: Locale) {
        if (!config.locales.includes(next)) throw Error('Unsupported locale');
        rememberLocale(next, config.storageKey);
        setCurrent(next);
        navigate?.(next);
    }
    return (
        <Context.Provider
            value={{
                locale,
                setLocale,
                t: (key, params) =>
                    translate(dictionaries[locale]!, key, params),
                format: formatters(locale)
            }}>
            {children}
        </Context.Provider>
    );
}
export function useLocale() {
    const state = useContext(Context);
    if (!state) throw Error('useLocale requires LocaleProvider');
    return state;
}
