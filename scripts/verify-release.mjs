import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    realpathSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const registry = 'https://npm.pkg.github.com';
const repo = 'LuzTech-Development/UI';
const targets = ['ui', 'ui-build', 'ui-theme'];
const manifest = key =>
    JSON.parse(readFileSync('packages/' + key + '/package.json'));
const run = (cmd, args, cwd) =>
    execFileSync(cmd, args, { cwd, stdio: 'inherit' });

function consume(pkg, file) {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), 'ui-consumer-')));
    try {
        const root = join(cwd, 'package.json');
        writeFileSync(root, '{"private":true}');
        writeFileSync(
            join(cwd, '.npmrc'),
            '@luztech-development:registry=' + registry + '\n'
        );
        run(
            'npm',
            [
                'install',
                '--no-audit',
                '--no-fund',
                '--ignore-scripts',
                '--no-save',
                '--cache',
                join(cwd, 'cache'),
                file ?? pkg.name + '@' + pkg.version
            ],
            cwd
        );
        const consumer = createRequire(root);
        const installed = join(cwd, 'node_modules', pkg.name);
        assert.equal(
            JSON.parse(readFileSync(join(installed, 'package.json'))).version,
            pkg.version
        );
        for (const [key, path] of Object.entries(pkg.exports)) {
            const entry = pkg.name + key.slice(1);
            assert.equal(consumer.resolve(entry), join(installed, path));
        }
        if (pkg.name.endsWith('/ui-theme')) {
            assert.deepEqual(
                readFileSync(consumer.resolve(pkg.name + '/theme.css')),
                readFileSync('packages/ui-theme/theme.css')
            );
        }
        console.log('Verified isolated installation', pkg.name, pkg.version);
    } finally {
        rmSync(cwd, { recursive: true, force: true });
    }
}

async function checkRegistry(key, before) {
    assert.ok(process.env.GH_TOKEN);
    const response = await fetch(
        'https://api.github.com/orgs/LuzTech-Development/packages/npm/' + key,
        {
            headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN }
        }
    );
    if (before && response.status === 404) return;
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.repository?.full_name, repo);
    assert.equal(
        data.visibility,
        key === 'ui-theme' ? 'private' : 'public',
        key === 'ui-theme'
            ? 'Expected a private theme'
            : 'Set only ' +
                  key +
                  ' to Public in GitHub Package settings and run verify again.'
    );
}

function pack(key, dir) {
    const pkg = manifest(key);
    const theme = key === 'ui-theme';
    const access = theme ? 'restricted' : 'public';
    run('pnpm', ['--filter', pkg.name, 'pack', '--pack-destination', dir]);
    const file = join(
        dir,
        'luztech-development-' + key + '-' + pkg.version + '.tgz'
    );
    const packed = JSON.parse(
        execFileSync('tar', ['-xOf', file, 'package/package.json'])
    );
    assert.equal(packed.name, pkg.name);
    assert.equal(packed.version, pkg.version);
    assert.deepEqual(packed.publishConfig, { registry, access });
    assert.equal(
        packed.repository.url.replace(/^git\+/, ''),
        'https://github.com/' + repo + '.git'
    );
    assert.ok(!JSON.stringify(packed).includes('workspace:'));
    if (!theme)
        assert.ok(
            !JSON.stringify(packed).includes('@luztech-development/ui-theme')
        );
    if (key === 'ui-build')
        assert.equal(
            packed.dependencies['@luztech-development/ui'],
            manifest('ui').version
        );
    run('npm', [
        'publish',
        file,
        '--dry-run',
        '--ignore-scripts',
        '--registry',
        registry,
        '--access',
        access
    ]);
    if (key !== 'ui-build') consume(pkg, file);
}

const [mode = 'dry-run', target, dir] = process.argv.slice(2);
assert.ok(['dry-run', 'prepare', 'before', 'verify'].includes(mode));
assert.equal(JSON.parse(readFileSync('package.json')).private, true);
if (mode !== 'dry-run') assert.ok(targets.includes(target));
for (const key of mode === 'dry-run' ? targets : [target]) {
    const pkg = manifest(key);
    assert.equal(pkg.name, '@luztech-development/' + key);
    assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
    if (mode === 'verify' || mode === 'before') {
        await checkRegistry(key, mode === 'before');
        if (mode === 'verify') consume(pkg);
        if (mode === 'before' && key === 'ui-build') {
            await checkRegistry('ui', false);
            consume(manifest('ui'));
        }
    } else if (mode === 'prepare') pack(key, dir);
    else {
        const temp = mkdtempSync(join(tmpdir(), 'ui-release-'));
        try {
            pack(key, temp);
        } finally {
            rmSync(temp, { recursive: true, force: true });
        }
    }
}
