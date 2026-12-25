// @ts-check
import { preferences } from './src/i18n/preferences.mjs';
import { defineSite } from '@luztech-development/ui-build';
import { website } from '@luztech-development/ui-build/presets';

// The catalog is produced here. Never fetch the previous deployment to build it.
export default defineSite({
  extends: website(),
  name: 'Typography',
  origin: 'https://ui.luztech.dev.br',
  i18n: preferences,
  theme: { color: '#0a0d10', background: '#0a0d10', colorScheme: 'dark' },
  assets: { directory: 'public' },
  icon: {
    source: 'public/icons/typography.svg',
    variants: ['color-inverted']
  },
  favicon: true,
  manifest: { apple: { title: 'LuzTech Typography' } },
  openGraph: {
    siteName: 'LuzTech Development',
    image: {
      source: { 'en-US': '/og-image-en.png', 'pt-BR': '/og-image-pt.png' }
    }
  }
});
