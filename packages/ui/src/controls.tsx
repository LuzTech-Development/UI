import { bindSelect, type SelectProps } from './select.js';
import {
    useEffect,
    useRef,
    useState,
    useId,
    type ReactNode,
    type ComponentPropsWithRef
} from 'react';
import { icons, type IconName } from './icons.generated.js';
import {
    activeTab,
    type Item,
    type NavLink,
    type Tone,
    type Appearance,
    type ControlSize,
    type ModalOptions
} from './navigation.js';
import { bindTabs, bindModal, setModalOpen } from './behaviors.js';
export function Icon({
    name,
    filled = false,
    size = 20,
    label
}: {
    name: IconName;
    filled?: boolean;
    size?: number;
    label?: string;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            focusable="false"
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}>
            {icons[name][filled ? 'filled' : 'regular'].map((d, i) => (
                <path key={i} d={d} />
            ))}
        </svg>
    );
}
type ButtonProps = ComponentPropsWithRef<'button'> & {
    appearance?: Appearance;
    size?: ControlSize;
    icon?: IconName;
    loading?: boolean;
    unstyled?: boolean;
};
export function Button({
    type = 'button',
    appearance = 'secondary',
    size = 'medium',
    icon,
    loading,
    children,
    disabled,
    unstyled,
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            {...props}
            data-ui-button={unstyled ? undefined : appearance}
            data-size={unstyled ? undefined : size}
            disabled={disabled || loading}
            aria-busy={loading || props['aria-busy']}>
            {loading ? (
                <span data-ui-spinner="" aria-hidden="true" />
            ) : (
                icon && <Icon name={icon} size={size === 'small' ? 16 : 20} />
            )}
            {children}
        </button>
    );
}
export function IconButton({
    label,
    ...props
}: Omit<ButtonProps, 'children'> & { label: string; icon: IconName }) {
    return (
        <Button
            appearance="subtle"
            {...props}
            aria-label={label}
            title={props.title ?? label}
        />
    );
}
export function Badge({
    tone = 'neutral',
    ...props
}: ComponentPropsWithRef<'span'> & { tone?: Tone }) {
    return <span data-ui-badge={tone} {...props} />;
}
export function Spinner({ label }: { label: string }) {
    return <span role="status" aria-label={label} data-ui-spinner="" />;
}
export function Skeleton(props: ComponentPropsWithRef<'div'>) {
    return <div aria-hidden="true" data-ui-skeleton="" {...props} />;
}
export function MessageBar({
    tone = 'info',
    children,
    ...props
}: ComponentPropsWithRef<'div'> & { tone?: Tone }) {
    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            data-ui-message={tone}
            {...props}>
            <Icon
                name={
                    tone === 'danger'
                        ? 'errorCircle'
                        : tone === 'success'
                          ? 'checkmarkCircle'
                          : tone === 'warning'
                            ? 'warning'
                            : 'info'
                }
            />
            <div>{children}</div>
        </div>
    );
}
export function Navigation({
    items,
    current,
    label,
    className
}: {
    items: readonly NavLink[];
    current: string;
    label: string;
    className?: string;
}) {
    return (
        <nav aria-label={label} data-ui-rail="" className={className}>
            {items.map(item => (
                <a
                    key={item.id}
                    href={item.href}
                    aria-current={item.id === current ? 'page' : undefined}>
                    {item.icon && (
                        <Icon name={item.icon} filled={current === item.id} />
                    )}
                    <span>{item.label}</span>
                </a>
            ))}
        </nav>
    );
}
export function Tabs({
    items,
    label,
    value,
    defaultValue,
    onChange,
    layout = 'responsive',
    children,
    className
}: {
    items: readonly Item[];
    label: string;
    value?: string;
    defaultValue?: string;
    onChange?: (id: string) => void;
    layout?: 'responsive' | 'horizontal';
    children: (id: string) => ReactNode;
    className?: string;
}) {
    const base = useId();
    const list = useRef<HTMLDivElement>(null);
    const [local, set] = useState(defaultValue);
    const selected = activeTab(items, value ?? local);
    function select(id: string) {
        if (id !== selected) {
            set(id);
            onChange?.(id);
        }
    }
    useEffect(
        () => bindTabs(list.current!, items, select),
        [items, layout, onChange, selected]
    );
    return (
        <div data-ui-tabs={layout} className={className}>
            <div
                ref={list}
                role="tablist"
                aria-label={label}
                data-layout={layout}
                data-ui-rail=""
                aria-orientation={
                    layout === 'responsive' ? 'vertical' : 'horizontal'
                }>
                {items.map(item => (
                    <button
                        type="button"
                        role="tab"
                        id={base + '-' + item.id}
                        key={item.id}
                        disabled={item.disabled}
                        aria-selected={item.id === selected}
                        tabIndex={item.id === selected ? 0 : -1}
                        aria-controls={base + '-panel-' + item.id}
                        data-tab={item.id}
                        onClick={() => select(item.id)}>
                        {item.icon && (
                            <Icon
                                name={item.icon}
                                filled={item.id === selected}
                            />
                        )}
                        <span>{item.label}</span>
                    </button>
                ))}
            </div>
            {items.map(item => (
                <div
                    key={item.id}
                    role="tabpanel"
                    tabIndex={0}
                    hidden={item.id !== selected}
                    id={base + '-panel-' + item.id}
                    aria-labelledby={base + '-' + item.id}>
                    {children(item.id)}
                </div>
            ))}
        </div>
    );
}
export function Modal({
    open,
    onClose,
    title,
    description,
    columns = 1,
    mobile = 'drawer',
    dismissible = true,
    closeLabel = 'Close',
    children,
    aside,
    footer,
    actions,
    className
}: ModalOptions & {
    open: boolean;
    onClose: () => void;
    children: ReactNode;
    aside?: ReactNode;
    footer?: ReactNode;
    actions?: ReactNode;
    className?: string;
}) {
    const id = useId();
    const ref = useRef<HTMLDialogElement>(null);
    const callback = useRef(onClose);
    useEffect(() => {
        callback.current = onClose;
    }, [onClose]);
    useEffect(
        () => bindModal(ref.current!, () => callback.current(), dismissible),
        [dismissible]
    );
    useEffect(() => {
        void setModalOpen(ref.current!, open);
    }, [open]);
    return (
        <dialog
            ref={ref}
            data-ui-modal=""
            className={className}
            data-columns={columns}
            data-mobile={mobile}
            aria-labelledby={id}
            aria-describedby={description ? id + '-description' : undefined}
            onClose={e => {
                if (
                    open &&
                    e.target === e.currentTarget &&
                    !e.currentTarget.open
                )
                    onClose();
            }}>
            <header>
                <div>
                    <h2 id={id}>{title}</h2>
                    {description && (
                        <p id={id + '-description'}>{description}</p>
                    )}
                </div>
                {actions}
                {dismissible && (
                    <IconButton
                        icon="dismiss"
                        data-ui-close=""
                        label={closeLabel}
                    />
                )}
            </header>
            <div data-ui-body="">
                <div>{children}</div>
                {aside && <aside>{aside}</aside>}
            </div>
            {footer && <footer>{footer}</footer>}
        </dialog>
    );
}

export function Select({
    label,
    options,
    placeholder,
    emptyText,
    searchable = true,
    id,
    name,
    defaultValue,
    value,
    disabled,
    required,
    onChange,
    className
}: SelectProps & {
    id?: string;
    value?: string;
    onChange?: (value: string) => void;
    className?: string;
}) {
    const generated = useId();
    const key = id ?? generated;
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (searchable) return bindSelect(ref.current!);
    }, [searchable, key]);
    useEffect(() => {
        const node = ref.current!;
        const native = node.querySelector('select')!;
        const input = node.querySelector('input');
        if (input) {
            input.disabled = native.disabled;
            input.setAttribute('aria-required', String(native.required));
            input.placeholder = placeholder ?? '';
            if (input.getAttribute('aria-expanded') === 'false')
                input.value = native.selectedOptions[0]?.text ?? '';
        }
    }, [value, options, disabled, required, placeholder, label]);
    return (
        <div ref={ref} data-ui-select="" className={className}>
            <label htmlFor={key}>{label}</label>
            <div data-ui-combo="">
                <select
                    id={key}
                    name={name}
                    value={value}
                    defaultValue={
                        value === undefined ? defaultValue : undefined
                    }
                    disabled={disabled}
                    required={required}
                    data-placeholder={placeholder}
                    data-empty={emptyText}
                    onChange={e => onChange?.(e.currentTarget.value)}>
                    {placeholder && (
                        <option hidden value="">
                            {placeholder}
                        </option>
                    )}
                    {options.map(o => (
                        <option
                            value={o.value}
                            key={o.value}
                            disabled={o.disabled}
                            data-keywords={o.keywords}>
                            {o.label}
                        </option>
                    ))}
                </select>
                <span data-ui-enhance="" />
                <Icon name="chevronDown" size={16} />
            </div>
        </div>
    );
}
