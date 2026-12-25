import { defineSite, website } from './site.ts';

export default defineSite({
    extends: website(),
    name: 'Example',
    origin: 'https://www.example',
    sitemap: {
        routes: async () => [
            { path: '/pt-br/sobre/', locale: 'pt-BR', translationKey: 'about' },
            { path: '/en-us/about/', locale: 'en-US', translationKey: 'about' }
        ]
    }
});
