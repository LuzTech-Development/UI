import { defineIcon, type IconSource, type IconVariant } from './icons.ts';

export type Favicon =
    | false
    | {
          icon?: IconSource;
          light?: IconVariant;
          dark?: IconVariant;
      };

// Build plan for a recolorable SVG. The renderer supplies the PNG fallback
// with an opaque contrasting background, independently of the SVG variants.
export function faviconPlan(favicon: Favicon = {}, base = '/') {
    if (favicon === false) return [];
    const variants = {
        light: favicon.light ?? 'black',
        dark: favicon.dark ?? 'white'
    } as const;
    const icon = defineIcon({
        ...(favicon.icon ?? { catalog: 'clean' }),
        variants: [variants.light, variants.dark]
    });
    const prefix = base.replace(/\/+$/, '') + '/';
    return [
        {
            icon,
            link: {
                rel: 'icon',
                type: 'image/png',
                sizes: '32x32',
                href: prefix + 'favicon-32x32.png'
            }
        },
        ...(['light', 'dark'] as const).map(scheme => ({
            icon,
            variant: variants[scheme],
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
