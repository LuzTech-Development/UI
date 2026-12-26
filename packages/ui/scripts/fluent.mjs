import { webLightTheme, webDarkTheme } from '@fluentui/tokens';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const names =
    'home settings add dismiss arrow_left arrow_right edit delete save more_horizontal chevron_down search person document calendar checkmark warning info copy arrow_download desktop_arrow_down mail alert apps folder navigation color text_font image grid panel_left list checkmark_circle error_circle eye filter'.split(
        ' '
    );
const icons = {};
for (const name of names) {
    const key = name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    icons[key] = {};
    for (const variant of ['regular', 'filled']) {
        const svg = await readFile(
            'node_modules/@fluentui/svg-icons/icons/' +
                name +
                '_24_' +
                variant +
                '.svg',
            'utf8'
        );
        if (!/^<svg [^>]+>(<path d="[^"]+"\/>)+<\/svg>\s*$/.test(svg))
            throw Error('Unexpected Fluent icon markup: ' + name);
        icons[key][variant] = Array.from(
            svg.matchAll(/<path d="([^"]+)"/g),
            m => m[1]
        );
    }
}
await mkdir('dist', { recursive: true });
const notice =
    '/*! Microsoft Fluent UI System Icons and tokens, MIT. See THIRD-PARTY.md */\n';
await writeFile(
    'src/icons.generated.ts',
    notice +
        'export const icons=' +
        JSON.stringify(icons) +
        ';\nexport type IconName=keyof typeof icons;\n'
);
const colors = {
    surface: 'colorNeutralBackground1',
    subtle: 'colorNeutralBackground3',
    text: 'colorNeutralForeground1',
    muted: 'colorNeutralForeground2',
    border: 'colorNeutralStroke1',
    accent: 'colorBrandBackground',
    hover: 'colorBrandBackgroundHover',
    pressed: 'colorBrandBackgroundPressed',
    'on-accent': 'colorNeutralForegroundOnBrand',
    link: 'colorBrandForeground1',
    focus: 'colorStrokeFocus2',
    danger: 'colorStatusDangerForeground1',
    warning: 'colorStatusWarningForeground1',
    success: 'colorStatusSuccessForeground1'
};
const common = {
    font: 'fontFamilyBase',
    radius: 'borderRadiusMedium',
    space: 'spacingHorizontalS',
    shadow: 'shadow16',
    quick: 'durationFaster',
    normal: 'durationNormal',
    enter: 'curveDecelerateMid',
    ease: 'curveEasyEase'
};
function css(theme, keys) {
    return Object.entries(keys)
        .map(([name, token]) => {
            if (!theme[token]) throw Error('Missing token ' + token);
            return '--ui-' + name + ':' + theme[token] + ';';
        })
        .join('\n');
}
await writeFile(
    'dist/fluent.css',
    notice +
        '@layer ui { :root,[data-ui-theme="light"]{' +
        css(webLightTheme, { ...colors, ...common }) +
        'color-scheme:light} [data-ui-theme="dark"]{' +
        css(webDarkTheme, colors) +
        'color-scheme:dark} }'
);
