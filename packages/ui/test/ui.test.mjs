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
} from '@luztech/ui/i18n';
import { localePaths, staticPaths } from '@luztech/ui/i18n/astro';
import { LocaleProvider, useLocale } from '@luztech/ui/i18n/react';
import { describePage } from '@luztech/ui/metadata';
import { usePageMetadata } from '@luztech/ui/metadata/react';
import {
    Field,
    LanguageSwitcher,
    Button,
    InstallPrompt
} from '@luztech/ui/react';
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
    assert.match(render(h(InstallPrompt, { locale: 'en-US' })), /hidden/);
});
