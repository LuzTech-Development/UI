import { defineSite } from '@luztech-development/ui-build';
import { website } from '@luztech-development/ui-build/presets';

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
