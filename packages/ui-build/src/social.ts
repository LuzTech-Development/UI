import sharp from 'sharp';
import { resolve, sep } from 'node:path';
import { card, type Emit } from './images.js';
import { hash } from './assets.js';
import { optionalFile } from './outputs.js';
import { localized, options, type SiteConfig } from './site.js';
import type { Page } from './discovery.js';
import { socialText, type DocumentInfo, type SocialImage } from './html.js';

export function socialImages(
    site: SiteConfig,
    root: string,
    dir: string,
    base: string,
    emit: Emit
) {
    const generated = new Map<string, SocialImage>();
    const config = options(site.openGraph).image;
    const origin = new URL(base, site.origin);
    return async (
        page: Page,
        info: DocumentInfo
    ): Promise<SocialImage | undefined> => {
        if (site.openGraph === false || page.error) return;
        const shared = site.extends.cards === 'site';
        const authored = !shared && !page.image && !!info.image;
        const local = shared ? undefined : (page.image ?? info.image);
        const explicit = local ?? localized(config?.source, page.locale);
        if (explicit) {
            const url = new URL(explicit, local ? page.url : origin);
            if (url.protocol !== 'https:')
                throw new Error('Social image URL must use HTTPS');
            const image: SocialImage = {
                url: url.href,
                width: authored
                    ? info.width
                    : local
                      ? undefined
                      : config?.width,
                height: authored
                    ? info.height
                    : local
                      ? undefined
                      : config?.height,
                type: authored ? info.imageType : undefined,
                alt: authored ? info.alt : undefined
            };
            if (url.origin === origin.origin && url.pathname.startsWith(base)) {
                const file = resolve(
                    dir,
                    decodeURIComponent(url.pathname.slice(base.length))
                );
                if (!file.startsWith(dir + sep))
                    throw new Error('Invalid social image path');
                const data = await optionalFile(file);
                if (data) {
                    const meta = await sharp(data).metadata();
                    image.width = meta.width;
                    image.height = meta.height;
                    image.type =
                        meta.format === 'svg'
                            ? 'image/svg+xml'
                            : 'image/' + meta.format;
                }
            }
            return image;
        }
        const title = socialText(site, page, info, base).title;
        const width = config?.width ?? 1200,
            height = config?.height ?? 630;
        if (!generated.has(title)) {
            const data = await card(site, root, title, width, height);
            const name = 'og/' + hash(data).slice(0, 16) + '.png';
            emit(name, data);
            generated.set(title, {
                url: new URL(name, origin).href,
                width,
                height,
                type: 'image/png'
            });
        }
        return generated.get(title);
    };
}
