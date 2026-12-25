import { defineIcon } from './icons.ts';

export function typeChecks() {
    // @ts-expect-error Wordmarks require text.
    defineIcon({ recipe: 'luztech-wordmark', variants: ['color'] });
    // @ts-expect-error Inversion is part of the variant.
    defineIcon({ catalog: 'clean', variants: ['color'], inverted: true });
    // @ts-expect-error Invalid suffix.
    defineIcon({ catalog: 'clean', variants: ['color-inverse'] });
    const mixed = {
        catalog: 'name',
        recipe: 'luztech-wordmark',
        text: 'Example',
        variants: ['black']
    } as const;
    // @ts-expect-error Sources cannot be mixed.
    defineIcon(mixed);
    // @ts-expect-error At least one variant is required.
    defineIcon({ catalog: 'clean', variants: [] });
    const icon = defineIcon({ catalog: 'clean', variants: ['white-inverted'] });
    const exact: 'white-inverted' = icon.variants[0];
    return exact;
}
