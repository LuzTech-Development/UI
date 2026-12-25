import { defineIcon } from '@luztech-development/ui-build';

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

import {
    defineSite,
    assetMap,
    type AssetMap,
    faviconPlan
} from '@luztech-development/ui-build';
import { application } from '@luztech-development/ui-build/presets';
const site = defineSite({
    extends: application(),
    name: 'Demo',
    origin: 'https://demo.example',
    assets: {
        icons: {
            console: {
                catalog: 'console',
                variants: ['color', 'white-inverted'],
                sizes: [64, 128]
            }
        }
    }
});
export async function checkMap() {
    const map: AssetMap<typeof site> = await assetMap(site);
    const url: string = map.icons.console.color[64];
    // @ts-expect-error This icon was never requested.
    map.icons.unknown;
    // @ts-expect-error This catalog size was never requested.
    map.icons.console.color[512];
    // @ts-expect-error This variant was never requested.
    map.icons.console.black;
    // @ts-expect-error There is no inversion switch.
    faviconPlan({ inverted: true });
    return url;
}
