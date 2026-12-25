import type { IconName } from './icons.generated.js';
import type { Alternates, Locale } from './i18n.js';
export interface Item {
    id: string;
    label: string;
    icon?: IconName;
    disabled?: boolean;
}
export type NavLink = Omit<Item, 'disabled'> & { href: string };
export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type Appearance =
    'primary' | 'secondary' | 'outline' | 'subtle' | 'transparent' | 'danger';
export type ControlSize = 'small' | 'medium' | 'large';
export interface ModalOptions {
    title: string;
    columns?: 1 | 2;
    mobile?: 'drawer' | 'fullscreen' | 'center';
    dismissible?: boolean;
    closeLabel?: string;
    description?: string;
}
export function languageLinks(current: Locale, links: Alternates) {
    return (Object.keys(links) as Locale[])
        .filter(tag => links[tag])
        .map(tag => ({
            tag,
            href: links[tag]!,
            active: current === tag,
            short: tag.slice(0, 2).toUpperCase()
        }));
}
export function pagination(
    current: number,
    total: number,
    links: { prev?: string; next?: string }
) {
    if (
        !Number.isInteger(current) ||
        !Number.isInteger(total) ||
        current < 1 ||
        current > total
    )
        throw Error('Invalid page range');
    return {
        current,
        total,
        visible: total > 1,
        prev: current > 1 ? links.prev : undefined,
        next: current < total ? links.next : undefined
    };
}
export function activeTab(items: readonly Item[], id?: string) {
    if (
        new Set(items.map(i => i.id)).size !== items.length ||
        items.some(i => !/^[\w-]+$/.test(i.id))
    )
        throw Error('Expected unique tab IDs');
    const enabled = items.filter(i => !i.disabled);
    if (!enabled.length) throw Error('Expected an enabled tab');
    return (enabled.find(i => i.id === id) ?? enabled[0]).id;
}
export function nextTab(
    items: readonly Item[],
    id: string,
    key: string,
    horizontal: boolean,
    rtl = false
) {
    const enabled = items.filter(i => !i.disabled);
    const index = enabled.findIndex(i => i.id === id);
    if (index < 0) return;
    if (key === 'Home') return enabled[0].id;
    if (key === 'End') return enabled.at(-1)!.id;
    const keys = horizontal
        ? ['ArrowLeft', 'ArrowRight']
        : ['ArrowUp', 'ArrowDown'];
    if (!keys.includes(key)) return;
    const step = (key === keys[0] ? -1 : 1) * (horizontal && rtl ? -1 : 1);
    return enabled[(index + step + enabled.length) % enabled.length].id;
}
