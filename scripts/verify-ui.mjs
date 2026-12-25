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
    const tar = join(dir, 'luztech-ui-' + ui.version + '.tgz');
    const files = execFileSync('tar', ['tzf', tar], { encoding: 'utf8' })
        .trim()
        .split('\n');
    for (const file of files)
        assert.match(
            file,
            /^package\/(dist\/[\w-]+\.(js|d\.ts)|astro\/[\w-]+\.(astro|ts)|tokens.css|package.json|LICENSE|README.md)$/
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
import {LanguageSwitcher,Button,Card,Field,ErrorBox} from '@luztech/ui/astro'
import {SiteHead} from '@luztech/ui/metadata/astro'
import '@luztech/ui/tokens.css'
---
<html><head><SiteHead locale="en-US" site={{name:'Sample',origin:'https://example.org'}} page={{title:'Demo'}} /></head>
<body><Card><Button>Save</Button><Field id="email" label="Email" error="Required"/><ErrorBox>Notice</ErrorBox></Card>
<LanguageSwitcher locale="en-US" alternates={{'pt-BR':'/pt-br/'}} /></body></html>`
            );
            run(root, 'exec', 'astro', 'build');
            const html = await readFile(join(root, 'dist/index.html'), 'utf8');
            for (const token of [
                '<title>Demo</title>',
                'for="email"',
                'aria-describedby="email-error"',
                'role="alert"',
                'type="button"',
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
 import {LocaleProvider,useLocale} from '@luztech/ui/i18n/react'
 import {usePageMetadata} from '@luztech/ui/metadata/react'
 import {Button} from '@luztech/ui/react'
 import assert from 'node:assert/strict'
 function Demo(){const {locale,t}=useLocale();usePageMetadata(locale,t('submit'));return h(Button,null,t('submit'))}
 assert.equal(renderToStaticMarkup(h(LocaleProvider,{config:{locales:['en-US'],defaultLocale:'en-US'},dictionaries:{'en-US':{submit:'Save'}}},h(Demo))),'<button type="button">Save</button>')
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
