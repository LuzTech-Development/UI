import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import {
    labels,
    rememberLocale,
    switchHref,
    type Locale,
    type Alternates
} from './i18n.js';
import { Button, Icon } from './controls.js';
export * from './controls.js';
export function Card(props: ComponentPropsWithRef<'div'>) {
    return <div data-ui-card="" {...props} />;
}
export function ErrorBox(props: ComponentPropsWithRef<'div'>) {
    return <div data-ui-message="danger" role="alert" {...props} />;
}
export function Field({
    id,
    label,
    error,
    labelClassName,
    ...props
}: ComponentPropsWithRef<'input'> & {
    label: ReactNode;
    error?: string;
    labelClassName?: string;
}) {
    const generated = useId();
    const key = id ?? generated;
    const description =
        [props['aria-describedby'], error && key + '-error']
            .filter(Boolean)
            .join(' ') || undefined;
    return (
        <>
            <label htmlFor={key} className={labelClassName}>
                {label}
            </label>
            <input
                data-ui-input=""
                {...props}
                id={key}
                aria-invalid={error ? true : props['aria-invalid']}
                aria-describedby={description}
            />
            {error && <ErrorBox id={key + '-error'}>{error}</ErrorBox>}
        </>
    );
}
export function LanguageSwitcher({
    locale,
    alternates,
    storageKey,
    queryKeys,
    label = labels[locale].language,
    className
}: {
    locale: Locale;
    alternates: Alternates;
    storageKey?: string;
    queryKeys?: readonly string[];
    label?: string;
    className?: string;
}) {
    return (
        <>
            {(Object.keys(alternates) as Locale[])
                .filter(l => l !== locale && alternates[l])
                .map(l => (
                    <a
                        key={l}
                        className={className}
                        href={alternates[l]}
                        hrefLang={l}
                        aria-label={label + ' (' + l + ')'}
                        onClick={e => {
                            e.currentTarget.href = switchHref(
                                alternates[l]!,
                                new URL(window.location.href),
                                queryKeys
                            );
                            rememberLocale(l, storageKey);
                        }}>
                        {l}
                    </a>
                ))}
        </>
    );
}
import { useEffect, useRef } from 'react';
import { bindInstall } from './install.js';
export function InstallPrompt({
    variant = 'text',
    locale,
    className
}: {
    locale: Locale;
    variant?: 'text' | 'icon';
    className?: string;
}) {
    const label = labels[locale].install;
    const icon = variant === 'icon';
    const attrs = icon ? { title: label, 'aria-label': label } : {};
    const content = icon ? <Icon name="desktopArrowDown" size={24} /> : label;
    const button = useRef<HTMLButtonElement>(null);
    const instructions = useRef<HTMLDetailsElement>(null);
    useEffect(() => bindInstall(button.current!, instructions.current!), []);
    return (
        <>
            <Button hidden ref={button} className={className} {...attrs}>
                {content}
            </Button>
            <details
                hidden
                ref={instructions}
                className={icon ? undefined : className}>
                <summary className={icon ? className : undefined} {...attrs}>
                    {content}
                </summary>
                <p>{labels[locale].ios}</p>
            </details>
        </>
    );
}
