import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Exercise Changesets on disposable manifests, never on the checkout.
const cwd = mkdtempSync(join(tmpdir(), 'ui-version-'));
const check = resolve('scripts/verify-release.mjs');
const keys = ['ui', 'ui-build', 'ui-theme'];
const file = key => join(cwd, 'packages', key, 'package.json');
const manifest = key => JSON.parse(readFileSync(file(key)));
try {
    mkdirSync(join(cwd, '.changeset'));
    for (const path of [
        'package.json',
        'pnpm-workspace.yaml',
        '.changeset/config.json'
    ]) {
        copyFileSync(path, join(cwd, path));
    }
    for (const key of keys) {
        mkdirSync(join(cwd, 'packages', key), { recursive: true });
        copyFileSync('packages/' + key + '/package.json', file(key));
    }
    const [major, minor, patch] = manifest('ui').version.split('.').map(Number);
    writeFileSync(
        join(cwd, '.changeset', 'theme-only.md'),
        '---\n"@luztech-development/ui-theme": patch\n---\n\nChange one color.\n'
    );
    execFileSync(resolve('node_modules/.bin/changeset'), ['version'], {
        cwd,
        stdio: 'inherit'
    });
    for (const key of keys)
        assert.equal(
            manifest(key).version,
            [major, minor, patch + 1].join('.')
        );
    execFileSync(process.execPath, [check, 'check'], { cwd, stdio: 'inherit' });
    const reject = (key, pkg) => {
        const original = readFileSync(file(key));
        writeFileSync(file(key), JSON.stringify(pkg));
        const result = spawnSync(process.execPath, [check, 'check'], { cwd });
        assert.equal(result.status, 1);
        assert.match(result.stderr.toString(), /AssertionError/);
        writeFileSync(file(key), original);
    };
    reject('ui-theme', { ...manifest('ui-theme'), version: '0.0.0' });
    const build = manifest('ui-build');
    build.dependencies[manifest('ui').name] = 'workspace:*';
    reject('ui-build', build);
    const theme = manifest('ui-theme');
    theme.publishConfig.access = 'public';
    reject('ui-theme', theme);
} finally {
    rmSync(cwd, { recursive: true, force: true });
}
