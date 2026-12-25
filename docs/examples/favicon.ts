import type { IconVariant } from './icons.ts';

export type Favicon =
    | false
    | {
          light: IconVariant;
          dark: IconVariant;
      };

// Build plan for a recolorable SVG. The renderer supplies the PNG fallback
// with an opaque contrasting background, independently of the SVG variants.
export function faviconPlan(
    favicon: Favicon = { light: 'black', dark: 'white' },
    base = '/'
) {
    if (favicon === false) return [];
    const prefix = base.replace(/\/+$/, '') + '/';
    return [
        {
            link: {
                rel: 'icon',
                type: 'image/png',
                sizes: '32x32',
                href: prefix + 'favicon-32x32.png'
            }
        },
        ...(['light', 'dark'] as const).map(scheme => ({
            variant: favicon[scheme],
            link: {
                rel: 'icon',
                type: 'image/svg+xml',
                sizes: 'any',
                media: `(prefers-color-scheme: ${scheme})`,
                href:
                    prefix +
                    (scheme === 'light' ? 'favicon.svg' : 'favicon-dark.svg')
            }
        }))
    ];
}
