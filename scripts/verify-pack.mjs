import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir = await mkdtemp(join(tmpdir(), 'ui-pack-'));
try {
    const pkg = JSON.parse(
        await readFile('packages/ui-build/package.json', 'utf8')
    );
    const { packageManager } = JSON.parse(
        await readFile('package.json', 'utf8')
    );
    execFileSync('pnpm', [
        '--filter',
        pkg.name,
        'pack',
        '--pack-destination',
        dir
    ]);
    const ui = JSON.parse(await readFile('packages/ui/package.json', 'utf8'));
    execFileSync('pnpm', [
        '--filter',
        ui.name,
        'pack',
        '--pack-destination',
        dir
    ]);
    const uiTarball = join(
        dir,
        'luztech-development-ui-' + ui.version + '.tgz'
    );
    const file = join(
        dir,
        'luztech-development-ui-build-' + pkg.version + '.tgz'
    );
    const files = execFileSync('tar', ['tzf', file], { encoding: 'utf8' })
        .trim()
        .split('\n');
    for (const name of files)
        assert.match(
            name,
            /^package\/(dist\/[\w-]+\.(js|d\.ts)|package\.json|LICENSE|README\.md)$/
        );
    for (const path of Object.values(pkg.exports)) {
        assert.ok(files.includes('package/' + path.slice(2)));
        assert.ok(
            files.includes('package/' + path.slice(2).replace(/\.js$/, '.d.ts'))
        );
    }
    assert.ok(files.includes('package/dist/cli.js'));
    await writeFile(
        join(dir, 'package.json'),
        JSON.stringify({
            private: true,
            type: 'module',
            packageManager,
            dependencies: {
                [pkg.name]: 'file:' + file,
                [ui.name]: 'file:' + uiTarball
            }
        })
    );
    await writeFile(
        join(dir, 'pnpm-workspace.yaml'),
        'autoInstallPeers: false\nstrictPeerDependencies: true\nallowBuilds:\n  sharp: true\n'
    );
    execFileSync('pnpm', ['install', '--prefer-offline'], {
        cwd: dir,
        stdio: 'inherit'
    });
    const smoke = `
 import {buildSite,defineSite} from '@luztech-development/ui-build'
 import {website} from '@luztech-development/ui-build/presets'
 import {luztech as astro} from '@luztech-development/ui-build/astro'
 import {luztech as vite} from '@luztech-development/ui-build/vite'
 import {mkdir,writeFile,access} from 'node:fs/promises'
 const site=defineSite({extends:website(),name:'Example',origin:'https://demo.example',icon:false,manifest:false,openGraph:false,favicon:false})
 astro(site);vite(site)
 await mkdir('dist')
 await writeFile('dist/index.html','<html><head></head><body>Test</body></html>')
 await buildSite(site,{outDir:'dist'})
 await access('dist/sitemap-index.xml')
 await access('node_modules/.bin/ui-build')
 `;
    execFileSync(process.execPath, ['--input-type=module', '-e', smoke], {
        cwd: dir,
        stdio: 'inherit'
    });
    console.log(
        'Verified package allowlist, declarations, CLI and standalone imports'
    );
} finally {
    await rm(dir, { recursive: true, force: true });
}
