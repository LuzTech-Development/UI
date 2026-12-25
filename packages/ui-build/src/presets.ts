export const application = () =>
    ({
        kind: 'application',
        indexing: false,
        sitemap: false,
        robots: true,
        cards: 'site'
    }) as const;
export const website = () =>
    ({
        kind: 'website',
        indexing: true,
        sitemap: true,
        robots: true,
        cards: 'page'
    }) as const;
