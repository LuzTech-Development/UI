import assert from 'node:assert/strict';
import { test } from 'node:test';
import { application, website } from '@luztech-development/ui-build/presets';
import { discoveryPlan, defineSite } from '@luztech-development/ui-build';

const app = defineSite({
    extends: application(),
    name: 'Console',
    origin: 'https://console.example'
});
const web = defineSite({ ...app, extends: website() });

test('application keeps robots but omits sitemap and discovery link', () => {
    assert.deepEqual(discoveryPlan(app), {
        meta: 'noindex, nofollow',
        robots: true,
        sitemap: false,
        sitemapDirective: undefined
    });
});
test('website advertises the sitemap on its own origin', () => {
    assert.deepEqual(discoveryPlan(web), {
        meta: 'index, follow',
        robots: true,
        sitemap: true,
        sitemapDirective: 'https://console.example/sitemap-index.xml'
    });
});
test('disabled indexing wins over an explicit sitemap request', () => {
    for (const sitemap of [true, { includeAlternates: true }]) {
        const result = discoveryPlan({ ...web, indexing: false, sitemap });
        assert.equal(result.sitemap, false);
        assert.equal(result.sitemapDirective, undefined);
    }
});
test('robots and sitemap can be disabled independently', () => {
    const noRobots = discoveryPlan({ ...web, robots: false });
    assert.equal(noRobots.sitemap, true);
    assert.equal(noRobots.sitemapDirective, undefined);
    const noMap = discoveryPlan({ ...web, sitemap: false });
    assert.equal(noMap.robots, true);
    assert.equal(noMap.sitemapDirective, undefined);
});
test('a public application can opt into sitemap generation explicitly', () => {
    assert.equal(discoveryPlan({ ...app, indexing: true }).sitemap, false);
    assert.equal(
        discoveryPlan({
            ...app,
            indexing: true,
            sitemap: { routes: [{ path: '/' }] }
        }).sitemap,
        true
    );
});
