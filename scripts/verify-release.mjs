import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    realpathSync,
    readdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPrivatePackage } from './verify-visibility.mjs';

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
                ...(pkg.name.endsWith('/ui-build')
                    ? [uiName + '@' + version]
                    : []),
                file ?? pkg.name + '@' + pkg.version
            ],
            cwd
        );
        const consumer = createRequire(root);
        const installed = join(cwd, 'node_modules', pkg.name);
        const actual = JSON.parse(
            readFileSync(join(installed, 'package.json'))
        );
        assert.equal(actual.name, pkg.name);
        assert.equal(actual.version, pkg.version);
        if (pkg.name === uiName) {
            assert.equal(
                consumer(uiName + '/i18n').parseLocale('pt-br'),
                'pt-BR'
            );
        }
        if (pkg.name.endsWith('/ui-build')) {
            checkPeer(actual, version);
            const peer = JSON.parse(
                readFileSync(join(cwd, 'node_modules', uiName, 'package.json'))
            );
            assert.equal(peer.version, version);
            assert.equal(
                createRequire(join(installed, 'package.json')).resolve(
                    uiName + '/i18n'
                ),
                consumer.resolve(uiName + '/i18n')
            );
            assert.equal(
                consumer(pkg.name + '/presets').website().kind,
                'website'
            );
        }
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
    if (!(await checkPrivatePackage(response, key, repo, before))) return false;
    if (before) {
        const versions = JSON.parse(
            execFileSync('npm', [
                'view',
                manifest(key).name,
                'versions',
                '--json',
                '--registry',
                registry
            ])
        );
        return [versions].flat().includes(version);
    }
    return true;
}

function pack(key, dir) {
    const pkg = manifest(key);
    const theme = key === 'ui-theme';
    const access = 'restricted';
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
    if (key === 'ui-build') checkPeer(packed, version);
    // npm publish --dry-run still queries the registry and rejects existing versions.
    const [report] = JSON.parse(
        execFileSync('npm', [
            'pack',
            file,
            '--dry-run',
            '--offline',
            '--ignore-scripts',
            '--json'
        ])
    );
    assert.equal(report.name, pkg.name);
    assert.equal(report.version, pkg.version);
    console.log('Verified offline archive', report.name, report.version);
    if (key !== 'ui-build') consume(pkg, file);
}

const uiName = manifest('ui').name;
const version = manifest('ui').version;
function checkPeer(pkg, expected) {
    assert.equal(pkg.dependencies?.[uiName], undefined);
    assert.equal(pkg.peerDependencies?.[uiName], expected);
    assert.ok(!pkg.peerDependenciesMeta?.[uiName]?.optional);
}

function checkGroup() {
    const config = JSON.parse(readFileSync('.changeset/config.json'));
    const keys = readdirSync('packages', { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => d.name)
        .sort();
    assert.deepEqual(keys, targets);
    assert.deepEqual(
        config.fixed.map(group => group.sort()),
        [targets.map(key => manifest(key).name).sort()]
    );
    assert.deepEqual(config.ignore, []);
    assert.equal(config.access, 'restricted');
    assert.match(version, /^\d+\.\d+\.\d+$/);
    for (const key of targets) {
        const pkg = manifest(key);
        assert.equal(pkg.name, '@luztech-development/' + key);
        assert.equal(pkg.version, version, key + ' must match UI ' + version);
        assert.ok(!pkg.private);
        assert.deepEqual(pkg.publishConfig, {
            registry,
            access: 'restricted'
        });
    }
    checkPeer(manifest('ui-build'), 'workspace:*');
    console.log('Verified coordinated release', version);
}

const [mode = 'dry-run', dir] = process.argv.slice(2);
assert.ok(['check', 'dry-run', 'prepare', 'publish', 'verify'].includes(mode));
assert.equal(JSON.parse(readFileSync('package.json')).private, true);
checkGroup();

if (mode === 'publish') {
    assert.equal(process.env.GITHUB_REPOSITORY, repo);
    assert.equal(process.env.GITHUB_REF, 'refs/heads/main');
    assert.equal(process.env.GITHUB_EVENT_NAME, 'workflow_dispatch');
    const existing = await Promise.all(
        targets.map(key => checkRegistry(key, true))
    );
    for (const [i, key] of targets.entries()) {
        if (existing[i]) {
            console.log('Already published', key, version);
            continue;
        }
        const archive = join(
            dir,
            'luztech-development-' + key + '-' + version + '.tgz'
        );
        run(
            'npm',
            [
                'publish',
                archive,
                '--ignore-scripts',
                '--registry',
                registry,
                '--access',
                manifest(key).publishConfig.access
            ],
            dir
        );
    }
} else if (mode === 'verify') {
    for (const key of targets) {
        try {
            await checkRegistry(key, false);
            consume(manifest(key));
        } catch (error) {
            console.error(key, error.message);
            process.exitCode = 1;
        }
    }
} else if (mode === 'prepare' || mode === 'dry-run') {
    const output =
        mode === 'prepare' ? dir : mkdtempSync(join(tmpdir(), 'ui-release-'));
    try {
        for (const key of targets) pack(key, output);
    } finally {
        if (mode === 'dry-run')
            rmSync(output, { recursive: true, force: true });
    }
}
