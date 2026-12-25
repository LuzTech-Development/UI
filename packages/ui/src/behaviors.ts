import { parseLocale, rememberLocale, switchHref } from './i18n.js';
import { nextTab, type Item } from './navigation.js';
import { waitForExit } from './motion.js';
export function bindTabs(
    list: HTMLElement,
    items: readonly Item[],
    select: (id: string) => void
) {
    const media = matchMedia('(max-width: 767px)');
    const horizontal = () =>
        media.matches || list.dataset.layout === 'horizontal';
    const orient = () =>
        list.setAttribute(
            'aria-orientation',
            horizontal() ? 'horizontal' : 'vertical'
        );
    const buttons = Array.from(
        list.querySelectorAll<HTMLButtonElement>('[role=tab]')
    );
    const keydown = (event: KeyboardEvent) => {
        const tab = buttons.find(b => b === event.target);
        if (!tab) return;
        const id = nextTab(
            items,
            tab.dataset.tab!,
            event.key,
            horizontal(),
            getComputedStyle(list).direction === 'rtl'
        );
        if (!id) return;
        event.preventDefault();
        select(id);
        buttons.find(b => b.dataset.tab === id)?.focus();
    };
    orient();
    list.addEventListener('keydown', keydown);
    media.addEventListener('change', orient);
    return () => {
        list.removeEventListener('keydown', keydown);
        media.removeEventListener('change', orient);
    };
}
const closing = new WeakMap<HTMLDialogElement, object>();
export async function setModalOpen(dialog: HTMLDialogElement, open: boolean) {
    if (open) {
        closing.delete(dialog);
        dialog.removeAttribute('data-closing');
        if (!dialog.open) {
            dialog.toggleAttribute(
                'data-nested',
                !!document.querySelector('dialog:modal')
            );
            dialog.showModal();
        }
    } else if (dialog.open && !closing.has(dialog)) {
        const token = {};
        closing.set(dialog, token);
        dialog.toggleAttribute('data-closing', true);
        await waitForExit(dialog);
        if (closing.get(dialog) !== token) return;
        closing.delete(dialog);
        dialog.close();
        dialog.removeAttribute('data-closing');
    }
}
export function bindModal(
    dialog: HTMLDialogElement,
    requestClose: () => void,
    dismissible = true
) {
    const controller = new AbortController();
    const { signal } = controller;
    const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
            e.target === dialog &&
            (e.clientX < r.left ||
                e.clientX > r.right ||
                e.clientY < r.top ||
                e.clientY > r.bottom)
        );
    };
    let pointer: number | undefined;
    dialog.addEventListener(
        'pointerdown',
        e => {
            pointer = outside(e) && e.button === 0 ? e.pointerId : undefined;
        },
        { signal }
    );
    dialog.addEventListener(
        'pointercancel',
        () => {
            pointer = undefined;
        },
        { signal }
    );
    dialog.addEventListener(
        'pointerup',
        e => {
            if (dismissible && pointer === e.pointerId && outside(e))
                requestClose();
            pointer = undefined;
        },
        { signal }
    );
    dialog.addEventListener(
        'cancel',
        e => {
            if (e.target === dialog) {
                e.preventDefault();
                if (dismissible) requestClose();
            }
        },
        { signal }
    );
    dialog.addEventListener(
        'click',
        e => {
            if (
                e.target instanceof Element &&
                e.target.closest('dialog') === dialog &&
                e.target.closest('[data-ui-close]')
            )
                requestClose();
        },
        { signal }
    );
    return () => controller.abort();
}

// Delegate so links inserted by Astro client navigation need no re-binding.
export function bindLanguageLinks(
    root: Document | HTMLElement,
    options: {
        selector?: string;
        storageKey?: string;
        queryKeys?: readonly string[];
    } = {}
) {
    const click = (event: Event) => {
        const link =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>(
                      options.selector ??
                          'a[data-preferred-locale][data-ui-query]'
                  )
                : null;
        if (!link || !root.contains(link) || event.defaultPrevented) return;
        const target = parseLocale(
            link.dataset.preferredLocale ?? link.dataset.locale ?? link.hreflang
        );
        if (!target || link.origin !== location.origin) return;
        link.href = switchHref(
            link.href,
            new URL(location.href),
            options.queryKeys ?? JSON.parse(link.dataset.uiQuery ?? '[]')
        );
        rememberLocale(target, options.storageKey ?? link.dataset.storageKey);
    };
    root.addEventListener('click', click);
    return () => root.removeEventListener('click', click);
}
export function bindDisclosure(trigger: HTMLButtonElement, panel: HTMLElement) {
    const controller = new AbortController();
    const { signal } = controller;
    function show(open: boolean) {
        trigger.setAttribute('aria-expanded', String(open));
        panel.hidden = !open;
    }
    show(trigger.getAttribute('aria-expanded') === 'true');
    trigger.addEventListener('click', () => show(Boolean(panel.hidden)), {
        signal
    });
    document.addEventListener(
        'keydown',
        event => {
            if (
                event.key === 'Escape' &&
                !panel.hidden &&
                !event.defaultPrevented &&
                !document.querySelector('dialog:modal')
            ) {
                show(false);
                trigger.focus();
            }
        },
        { signal }
    );
    document.addEventListener(
        'click',
        event => {
            if (
                !panel.hidden &&
                event.target instanceof Node &&
                !panel.contains(event.target) &&
                !trigger.contains(event.target)
            )
                show(false);
        },
        { signal }
    );
    return () => controller.abort();
}
