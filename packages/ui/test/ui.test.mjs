import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import {
    resolveLocale,
    browserLocale,
    localizedPath,
    rememberLocale,
    switchHref,
    validateMessages,
    translate,
    formatters
} from '@luztech-development/ui/i18n';
import { localePaths, staticPaths } from '@luztech-development/ui/i18n/astro';
import { LocaleProvider, useLocale } from '@luztech-development/ui/i18n/react';
import { describePage } from '@luztech-development/ui/metadata';
import { usePageMetadata } from '@luztech-development/ui/metadata/react';
import {
    Field,
    LanguageSwitcher,
    Button,
    InstallPrompt
} from '@luztech-development/ui/react';
const config = {
    locales: ['en-US', 'pt-BR'],
    defaultLocale: 'en-US',
    base: '/docs/'
};
test('route, legacy choice, supported browser languages and English fallback', () => {
    const input = {
        pathname: '/docs/en-us/abc',
        stored: 'pt-br',
        languages: ['fr', 'en-GB']
    };
    assert.equal(resolveLocale(config, input), 'en-US');
    delete input.pathname;
    assert.equal(resolveLocale(config, input), 'pt-BR');
    assert.equal(
        resolveLocale(config, { languages: ['xx', 'pt-PT'] }),
        'pt-BR'
    );
    assert.equal(
        resolveLocale(
            { ...config, detectBrowserLanguage: false },
            { languages: ['pt'] }
        ),
        'en-US'
    );
    assert.equal(browserLocale(config), 'en-US');
    assert.doesNotThrow(() => rememberLocale('pt-BR'));
    assert.throws(() => resolveLocale({ ...config, locales: ['fr'] }));
});
test('explicit slug translations, optional prefix and trailing slash', () => {
    assert.deepEqual(localePaths(config, { 'pt-BR': '/sobre' }), {
        'pt-BR': '/docs/pt-br/sobre/'
    });
    assert.equal(
        localizedPath(
            { ...config, prefixDefaultLocale: false, trailingSlash: false },
            'en-US',
            '/about'
        ),
        '/docs/about'
    );
    assert.deepEqual(
        staticPaths(config).map(p => p.params.locale),
        ['en-us', 'pt-br']
    );
    assert.equal(
        localizedPath({ ...config, locales: ['en-US'] }, 'en-US', '/blog'),
        '/docs/blog/'
    );
    assert.throws(() => localizedPath(config, 'en-US', '/../private'));
    assert.throws(() => localizedPath(config, 'en-US', '//outside'));
});
test('URL switches copy only allowed parameters and simple anchors', () => {
    const current = new URL(
        'https://example.org/docs/en-us/?page=2&token=secret#sample'
    );
    assert.equal(
        switchHref('/docs/pt-br/', current, ['page']),
        '/docs/pt-br/?page=2#sample'
    );
    current.hash = 'access_token=example';
    assert.equal(switchHref('/ok', current), '/ok');
    assert.throws(() => switchHref('//outside.example/', current));
});
test('translation keys, placeholders, errors and number formatting', () => {
    const en = { welcome: 'Hello {name}' };
    validateMessages({ 'en-US': en, 'pt-BR': { welcome: 'Olá {name}' } });
    for (const bad of [{ hello: 'Oi' }, { welcome: 'Olá {user}' }])
        assert.throws(() => validateMessages({ 'en-US': en, 'pt-BR': bad }));
    assert.equal(translate(en, 'welcome', { name: 'Ada' }), 'Hello Ada');
    assert.throws(() => translate(en, 'welcome'));
    assert.throws(() => translate(en, 'unknown'));
    assert.equal(formatters('pt-BR').number(1.5), '1,5');
});
test('metadata cleans tracking and resolves article previews', () => {
    const page = describePage({
        locale: 'pt-BR',
        site: { origin: 'https://example.org', name: 'Test' },
        page: {
            title: 'Demo',
            canonical: '/article/?utm_source=ads&id=1#fragment',
            image: 'cover.png',
            type: 'article'
        }
    });
    assert.equal(page.canonical, 'https://example.org/article/?id=1');
    assert.equal(page.image, 'https://example.org/article/cover.png');
    assert.equal(page.locale, 'pt_BR');
});
test('React provider renders deterministically without browser APIs', () => {
    function Demo() {
        const { locale, t } = useLocale();
        usePageMetadata(locale, 'Title');
        return h(Button, { disabled: true }, t('ok'));
    }
    const dictionaries = { 'en-US': { ok: 'Save' }, 'pt-BR': { ok: 'Salvar' } };
    assert.match(
        render(
            h(
                LocaleProvider,
                { config, dictionaries, locale: 'pt-BR' },
                h(Demo)
            )
        ),
        /disabled=""[^>]*>Salvar/
    );
    assert.throws(() => render(h(Demo)), /LocaleProvider/);
});
test('controls preserve accessible names and links without JS', () => {
    const html = render(
        h(Field, {
            id: 'email',
            label: 'Email',
            error: 'Required',
            'aria-describedby': 'help'
        })
    );
    for (const text of [
        'for="email"',
        'aria-invalid="true"',
        'aria-describedby="help email-error"',
        'role="alert"'
    ])
        assert.ok(html.includes(text));
    assert.equal(
        render(
            h(LanguageSwitcher, {
                locale: 'pt-BR',
                alternates: { 'pt-BR': '/' }
            })
        ),
        ''
    );
    assert.match(
        render(
            h(LanguageSwitcher, {
                locale: 'pt-BR',
                alternates: { 'en-US': '/en-us/' }
            })
        ),
        /href="\/en-us\/"/
    );
    const plain = render(h(InstallPrompt, { locale: 'en-US' }));
    assert.match(plain, /hidden/);
    assert.match(plain, />Install app<\/button>/);
    const icon = render(h(InstallPrompt, { locale: 'pt-BR', variant: 'icon' }));
    for (const tag of ['button', 'summary']) {
        assert.match(
            icon,
            new RegExp(
                '<' +
                    tag +
                    '[^>]*title="Instalar aplicativo"[^>]*aria-label="Instalar aplicativo"[^>]*><svg'
            )
        );
    }
});

import {
    nextTab,
    activeTab,
    pagination,
    languageLinks
} from '@luztech-development/ui/navigation';
import { icons } from '@luztech-development/ui/icons';
import {
    Navigation,
    Tabs,
    Modal,
    IconButton,
    MessageBar
} from '@luztech-development/ui/react';
const items = [
    { id: 'one', label: 'One', icon: 'home' },
    { id: 'two', label: 'Two', disabled: true },
    { id: 'three', label: 'Three' }
];
test('vertical and horizontal tab navigation wraps, honors RTL and skips disabled items', () => {
    assert.equal(activeTab(items, 'two'), 'one');
    assert.equal(nextTab(items, 'one', 'ArrowDown', false), 'three');
    assert.equal(nextTab(items, 'three', 'ArrowRight', true), 'one');
    assert.equal(nextTab(items, 'one', 'ArrowRight', false), undefined);
    assert.equal(nextTab(items, 'one', 'ArrowRight', true, true), 'three');
    assert.equal(nextTab(items, 'three', 'Home', true), 'one');
    assert.equal(nextTab(items, 'one', 'End', false), 'three');
    assert.throws(() => activeTab([items[0], items[0]]));
    assert.throws(() => activeTab([]));
});
test('editorial navigation leaves URLs and presentation to the site', () => {
    assert.deepEqual(languageLinks('pt-BR', { 'pt-BR': '/base/artigos/' }), [
        { tag: 'pt-BR', short: 'PT', active: true, href: '/base/artigos/' }
    ]);
    assert.equal(pagination(1, 1, {}).visible, false);
    assert.equal(
        pagination(1, 2, { prev: '/bad', next: '/page/2/' }).prev,
        undefined
    );
    assert.equal(pagination(2, 2, { prev: '/posts/' }).prev, '/posts/');
    assert.throws(() => pagination(0, 4, {}));
});
test('Fluent icons, actions and semantic controls render without a DOM', () => {
    for (const pair of Object.values(icons))
        for (const style of ['regular', 'filled'])
            assert.ok(pair[style].length);
    assert.match(
        render(h(IconButton, { icon: 'save', label: 'Save' })),
        /aria-label="Save"/
    );
    assert.match(render(h(Button, { loading: true }, 'Saving')), /disabled=""/);
    assert.match(
        render(h(MessageBar, { tone: 'danger' }, 'Oops')),
        /role="alert"/
    );
    assert.match(
        render(
            h(Navigation, {
                items: [{ ...items[0], href: '/' }],
                current: 'one',
                label: 'Primary'
            })
        ),
        /aria-current="page"/
    );
    assert.match(
        render(h(Tabs, { items, label: 'Views' }, id => id)),
        /aria-selected="true"/
    );
    const modal = render(
        h(
            Modal,
            {
                title: 'Editor',
                open: false,
                onClose: () => {},
                columns: 2,
                aside: 'Preview'
            },
            'Form'
        )
    );
    assert.match(modal, /data-columns="2"/);
    assert.match(modal, /<aside>Preview<\/aside>/);
});

test('unprefixed default routes take precedence over preferences only within the base', () => {
    const c = { ...config, prefixDefaultLocale: false };
    for (const pathname of ['/docs', '/docs/', '/docs/about/']) {
        assert.equal(
            resolveLocale(c, { pathname, stored: 'pt-br', languages: ['pt'] }),
            'en-US'
        );
    }
    assert.equal(
        resolveLocale(c, { pathname: '/docs/pt-br/sobre/', stored: 'en-us' }),
        'pt-BR'
    );
    for (const pathname of [undefined, '/other/', '/docs2/'])
        assert.equal(resolveLocale(c, { pathname, stored: 'pt-br' }), 'pt-BR');
    assert.equal(
        resolveLocale(config, { pathname: '/docs/', stored: 'pt-br' }),
        'pt-BR'
    );
    assert.equal(
        resolveLocale({ ...c, base: '/' }, { pathname: '/', stored: 'pt-br' }),
        'en-US'
    );
});
test('localized paths normalize slash runs, dotted directories, files and base roots', () => {
    const slash = '/'.repeat(50000);
    const dots = '.'.repeat(50000);
    const c = { ...config, base: '/docs' + slash };
    assert.equal(
        localizedPath(c, 'en-US', '/page' + slash),
        '/docs/en-us/page/'
    );
    assert.equal(
        localizedPath(c, 'en-US', '/' + dots + '/page'),
        '/docs/en-us/' + dots + '/page/'
    );
    assert.equal(
        localizedPath(c, 'en-US', '/v1.0/about.html'),
        '/docs/en-us/v1.0/about.html'
    );
    assert.equal(
        localizedPath(
            {
                ...c,
                base: '/',
                prefixDefaultLocale: false,
                trailingSlash: false
            },
            'en-US'
        ),
        '/'
    );
});
