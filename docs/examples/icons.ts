// Proposed contract only. No rendering or authorization is performed here.
type Color = 'black' | 'white' | 'color';
export type IconVariant = Color | `${Color}-inverted`;
export type IconSize = 16 | 32 | 64 | 128 | 180 | 192 | 256 | 512 | 1024;

export type IconSource =
    | {
          catalog: 'clean' | 'name';
          recipe?: never;
          text?: never;
          source?: never;
      }
    | { source: string; catalog?: never; recipe?: never; text?: never }
    | {
          /** WARNING: Using the generated icon requires explicit written approval from LuzTech. */
          recipe: 'luztech-wordmark';
          text: string;
          catalog?: never;
          source?: never;
      };

export type IconConfig = IconSource & {
    variants: readonly [IconVariant, ...IconVariant[]];
    sizes?: readonly [IconSize, ...IconSize[]];
    inverted?: never;
};

export function defineIcon<const T extends IconConfig>(icon: T): T {
    if (icon.recipe === 'luztech-wordmark') {
        if (!icon.text.trim())
            throw new Error('Wordmark text cannot be blank.');
        console.warn(
            '[LuzTech Wordmark] Using the generated icon requires explicit written approval from LuzTech. Generating or downloading it does not grant permission.'
        );
    }
    return icon;
}

// Preserve existing /icons/<id>/<size>x/[inverted/]<color>.png URLs.
export function pngFilename(variant: IconVariant): string {
    return variant.endsWith('-inverted')
        ? `inverted/${variant.slice(0, -'-inverted'.length)}.png`
        : `${variant}.png`;
}
