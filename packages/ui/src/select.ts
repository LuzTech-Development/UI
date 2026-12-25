export type SelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
    keywords?: string;
};
export interface SelectProps {
    label: string;
    options: readonly SelectOption[];
    name?: string;
    defaultValue?: string;
    disabled?: boolean;
    required?: boolean;
    searchable?: boolean;
    placeholder?: string;
    emptyText?: string;
}
export function normalizeSearch(text: string) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
// Keep the native control for form submission and no-script use. The enhanced
// combobox owns only transient text and active-option state.
export function bindSelect(root: HTMLElement) {
    const select = root.querySelector('select')!;
    const label = root.querySelector('label')!;
    const host = root.querySelector<HTMLElement>('[data-ui-enhance]')!;
    const controller = new AbortController();
    const { signal } = controller;
    const input = document.createElement('input');
    input.id = select.id + '-input';
    input.autocomplete = 'off';
    input.type = 'text';
    input.role = 'combobox';
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-haspopup', 'listbox');
    input.placeholder = select.dataset.placeholder ?? '';
    const list = document.createElement('div');
    list.id = select.id + '-list';
    list.role = 'listbox';
    list.setAttribute('aria-label', label.textContent ?? '');
    list.dataset.uiOptions = '';
    list.hidden = true;
    const popover = typeof list.showPopover === 'function';
    if (popover) list.popover = 'manual';
    input.setAttribute('aria-controls', list.id);
    label.htmlFor = input.id;
    select.hidden = true;
    host.append(input, list);
    let active = -1;
    let query = '';
    // Never commit a different option just because it occupies an old row index.
    const rendered = new Map<number, string>();
    let visible: number[] = [];
    function sync() {
        input.disabled = select.disabled;
        input.setAttribute('aria-required', String(select.required));
        if (list.hidden) input.value = select.selectedOptions[0]?.text ?? '';
    }
    function close() {
        if (popover && list.matches(':popover-open')) list.hidePopover();
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        sync();
    }
    function position() {
        if (list.hidden) return;
        const box = input.getBoundingClientRect();
        const viewport = window.visualViewport;
        const bottom =
            (viewport?.height ?? innerHeight) + (viewport?.offsetTop ?? 0);
        const above = box.top - (viewport?.offsetTop ?? 0);
        const below = bottom - box.bottom;
        const flip = below < 200 && above > below;
        list.style.width = box.width + 'px';
        list.style.left = box.left + 'px';
        list.style.maxHeight =
            Math.max(0, Math.min(280, (flip ? above : below) - 12)) + 'px';
        list.style.top =
            (flip ? box.top - list.offsetHeight - 4 : box.bottom + 4) + 'px';
    }
    function highlight(index: number) {
        active = index;
        for (const row of list.querySelectorAll<HTMLElement>('[role=option]')) {
            const selected = Number(row.dataset.index) === index;
            row.toggleAttribute('data-active', selected);
            if (selected) {
                input.setAttribute('aria-activedescendant', row.id);
                if (row.offsetTop < list.scrollTop)
                    list.scrollTop = row.offsetTop;
                else if (
                    row.offsetTop + row.offsetHeight >
                    list.scrollTop + list.clientHeight
                )
                    list.scrollTop =
                        row.offsetTop + row.offsetHeight - list.clientHeight;
            }
        }
        if (index < 0) input.removeAttribute('aria-activedescendant');
    }
    function show(search = '', preserve?: string) {
        if (select.disabled) return;
        query = search;
        rendered.clear();
        const term = normalizeSearch(query);
        list.replaceChildren();
        visible = [];
        Array.from(select.options).forEach((option, index) => {
            if (
                option.hidden ||
                !normalizeSearch(
                    option.text + ' ' + (option.dataset.keywords ?? '')
                ).includes(term)
            )
                return;
            const row = document.createElement('div');
            row.id = list.id + '-' + index;
            row.role = 'option';
            row.textContent = option.text;
            row.dataset.index = String(index);
            row.setAttribute('aria-selected', String(option.selected));
            row.setAttribute('aria-disabled', String(option.disabled));
            if (!option.disabled) {
                visible.push(index);
                rendered.set(index, option.value);
            }
            list.append(row);
        });
        if (!list.childElementCount) {
            const message = document.createElement('div');
            message.role = 'status';
            message.textContent = select.dataset.empty ?? 'No results';
            list.append(message);
        }
        list.hidden = false;
        if (popover && !list.matches(':popover-open')) list.showPopover();
        input.setAttribute('aria-expanded', 'true');
        position();
        highlight(
            preserve !== undefined
                ? (visible.find(i => rendered.get(i) === preserve) ?? -1)
                : !term && visible.includes(select.selectedIndex)
                  ? select.selectedIndex
                  : (visible[0] ?? -1)
        );
    }
    function choose(index: number) {
        const option = select.options[index];
        if (
            list.hidden ||
            select.disabled ||
            !option ||
            option.disabled ||
            option.hidden ||
            rendered.get(index) !== option.value
        )
            return;
        const changed = select.selectedIndex !== index;
        select.selectedIndex = index;
        close();
        if (changed) {
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
            queueMicrotask(sync);
        }
    }
    // Both Astro DOM updates and React commits can change the native options
    // while a search is open. Keep the user's query and highlighted value.
    const observer = new MutationObserver(() => {
        if (select.disabled || list.hidden) close();
        else show(query, rendered.get(active));
    });
    observer.observe(select, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
            'value',
            'disabled',
            'hidden',
            'data-keywords',
            'selected'
        ]
    });
    input.addEventListener(
        'click',
        event => {
            if (list.hidden) {
                show();
                input.select();
            } else {
                const box = input.getBoundingClientRect();
                if (
                    (getComputedStyle(input).direction === 'rtl'
                        ? event.clientX - box.left
                        : box.right - event.clientX) < 40
                )
                    close();
            }
        },
        { signal }
    );
    input.addEventListener('focus', () => input.select(), { signal });
    input.addEventListener('input', () => show(input.value), { signal });
    input.addEventListener('blur', close, { signal });
    input.addEventListener(
        'keydown',
        event => {
            if (event.isComposing) return;
            if (event.key === 'Escape' && !list.hidden) {
                event.preventDefault();
                event.stopPropagation();
                close();
            } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
                event.preventDefault();
                if (list.hidden) {
                    show();
                    return;
                }
                if (!visible.length) return;
                const step = event.key === 'ArrowDown' ? 1 : -1;
                if (active < 0) {
                    highlight(
                        step === 1 ? visible[0] : visible[visible.length - 1]
                    );
                    return;
                }
                highlight(
                    visible[
                        (visible.indexOf(active) + step + visible.length) %
                            visible.length
                    ]
                );
            } else if (!list.hidden && event.key === 'Enter') {
                event.preventDefault();
                choose(active);
            } else if (
                !list.hidden &&
                (event.key === 'Home' || event.key === 'End')
            ) {
                event.preventDefault();
                highlight(
                    (event.key === 'Home' ? visible[0] : visible.at(-1)) ?? -1
                );
            }
        },
        { signal }
    );
    list.addEventListener('mousedown', e => e.preventDefault(), { signal });
    list.addEventListener(
        'click',
        e => {
            const row =
                e.target instanceof Element
                    ? e.target.closest<HTMLElement>('[data-index]')
                    : null;
            if (row) choose(Number(row.dataset.index));
        },
        { signal }
    );
    select.addEventListener('change', sync, { signal });
    select.addEventListener(
        'invalid',
        e => {
            e.preventDefault();
            input.setAttribute('aria-invalid', 'true');
            input.focus();
        },
        { signal }
    );
    select.addEventListener(
        'change',
        () => {
            if (select.validity.valid) input.removeAttribute('aria-invalid');
        },
        { signal }
    );
    select.form?.addEventListener(
        'reset',
        () =>
            queueMicrotask(() => {
                input.removeAttribute('aria-invalid');
                close();
            }),
        { signal }
    );
    window.addEventListener('resize', position, { signal });
    window.visualViewport?.addEventListener('resize', position, { signal });
    window.addEventListener('scroll', position, { capture: true, signal });
    sync();
    return () => {
        observer.disconnect();
        controller.abort();
        close();
        host.replaceChildren();
        select.hidden = false;
        label.htmlFor = select.id;
    };
}
