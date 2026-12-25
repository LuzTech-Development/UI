import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = await mkdtemp(join(tmpdir(), 'ui-consumers-'));
const { packageManager, dependencies } = JSON.parse(
    await readFile('package.json', 'utf8')
);
const ui = JSON.parse(await readFile('packages/ui/package.json', 'utf8'));
const run = (cwd, ...args) =>
    execFileSync('pnpm', args, { cwd, stdio: 'inherit' });
try {
    run(process.cwd(), '--filter', ui.name, 'pack', '--pack-destination', dir);
    const theme = JSON.parse(
        await readFile('packages/ui-theme/package.json', 'utf8')
    );
    run(
        process.cwd(),
        '--filter',
        theme.name,
        'pack',
        '--pack-destination',
        dir
    );
    const themeFiles = execFileSync(
        'tar',
        [
            'tzf',
            join(dir, 'luztech-development-ui-theme-' + theme.version + '.tgz')
        ],
        { encoding: 'utf8' }
    )
        .trim()
        .split('\n');
    assert.deepEqual(themeFiles.sort(), [
        'package/LICENSE',
        'package/README.md',
        'package/package.json',
        'package/theme.css'
    ]);
    assert.equal(theme.publishConfig.registry, 'https://npm.pkg.github.com');
    assert.equal(theme.publishConfig.access, 'restricted');
    const tar = join(dir, 'luztech-development-ui-' + ui.version + '.tgz');
    const files = execFileSync('tar', ['tzf', tar], { encoding: 'utf8' })
        .trim()
        .split('\n');
    for (const file of files)
        assert.match(
            file,
            /^package\/(dist\/[\w.-]+\.(js|d\.ts|css)|astro\/[\w-]+\.(astro|ts)|styles.css|THIRD-PARTY.md|tokens.css|package.json|LICENSE|README.md)$/
        );
    for (const path of Object.values(ui.exports)) {
        assert.ok(files.includes('package/' + path.slice(2)));
        if (path.endsWith('.js'))
            assert.ok(
                files.includes(
                    'package/' + path.slice(2).replace(/\.js$/, '.d.ts')
                )
            );
    }
    assert.ok(files.includes('package/THIRD-PARTY.md'));
    assert.ok(files.includes('package/dist/fluent.css'));
    assert.ok(!JSON.stringify(ui).includes('@luztech-development/ui-theme'));
    for (const framework of ['astro', 'react']) {
        const root = join(dir, framework);
        await mkdir(root);
        const deps = framework === 'astro' ? ['astro'] : ['react', 'react-dom'];
        const versions = Object.fromEntries(
            deps.map(d => [d, dependencies[d].replace(/^\^/, '')])
        );
        await writeFile(
            join(root, 'package.json'),
            JSON.stringify({
                private: true,
                type: 'module',
                packageManager,
                dependencies: { [ui.name]: 'file:' + tar, ...versions }
            })
        );
        await writeFile(
            join(root, 'pnpm-workspace.yaml'),
            'allowBuilds:\n  sharp: true\n  esbuild: true\n'
        );
        run(root, 'install', '--prefer-offline');
        const absent = framework === 'astro' ? 'react' : 'astro';
        execFileSync(
            process.execPath,
            [
                '--input-type=module',
                '-e',
                "import assert from 'node:assert/strict';assert.throws(()=>import.meta.resolve('" +
                    absent +
                    "'),{code:'ERR_MODULE_NOT_FOUND'})"
            ],
            { cwd: root }
        );
        if (framework === 'astro') {
            await mkdir(join(root, 'src/pages'), { recursive: true });
            await writeFile(
                join(root, 'src/pages/index.astro'),
                `---
import {LanguageSwitcher,Button,Card,Field,ErrorBox,Select} from '@luztech-development/ui/astro'
import {SiteHead} from '@luztech-development/ui/metadata/astro'
import '@luztech-development/ui/styles.css'
---
<html><head><SiteHead locale="en-US" site={{name:'Sample',origin:'https://example.org'}} page={{title:'Demo'}} /></head>
<body><Select id="city" label="City" options={[{value:'sp',label:'São Paulo'}]}/><Card><Button>Save</Button><Field id="email" label="Email" error="Required"/><ErrorBox>Notice</ErrorBox></Card>
<LanguageSwitcher locale="en-US" alternates={{'pt-BR':'/pt-br/'}} /></body></html>`
            );
            await writeFile(
                join(root, 'src/pages/account.astro'),
                `---
import {SiteHead} from '@luztech-development/ui/metadata/astro'
---
<html><head><SiteHead site={{origin:'https://example.org',name:'App',openGraph:false}} locale="en-US" page={{title:'Account',description:'Information',image:'/internal.png',noIndex:true}} /></head><body></body></html>`
            );
            run(root, 'exec', 'astro', 'build');
            const account = await readFile(
                join(root, 'dist/account/index.html'),
                'utf8'
            );
            assert.doesNotMatch(account, /og:|twitter:|internal.png/i);
            assert.match(account, /<title>Account<\/title>/);
            assert.match(account, /noindex/);

            const html = await readFile(join(root, 'dist/index.html'), 'utf8');
            for (const token of [
                '<title>Demo</title>',
                'property="og:title"',
                'name="twitter:title"',
                'for="email"',
                'aria-describedby="email-error"',
                'role="alert"',
                'type="button"',
                '<select',
                'São Paulo',
                'href="/pt-br/"'
            ])
                assert.ok(html.includes(token), token);
            assert.doesNotMatch(html, /luztech\.dev\.br|Space Grotesk/);
        } else {
            execFileSync(
                process.execPath,
                [
                    '--input-type=module',
                    '-e',
                    `
 import {createElement as h} from 'react'
 import {renderToStaticMarkup} from 'react-dom/server'
 import {LocaleProvider,useLocale} from '@luztech-development/ui/i18n/react'
 import {usePageMetadata} from '@luztech-development/ui/metadata/react'
 import {Button} from '@luztech-development/ui/react'
 import assert from 'node:assert/strict'
 function Demo(){const {locale,t}=useLocale();usePageMetadata(locale,t('submit'));return h(Button,null,t('submit'))}
 assert.match(renderToStaticMarkup(h(LocaleProvider,{config:{locales:['en-US'],defaultLocale:'en-US'},dictionaries:{'en-US':{submit:'Save'}}},h(Demo))),/data-ui-button="secondary".*>Save</)
 `
                ],
                { cwd: root }
            );
        }
        console.log(
            'Verified isolated ' + framework + ' consumer without ' + absent
        );
    }
} finally {
    await rm(dir, { recursive: true, force: true });
}
