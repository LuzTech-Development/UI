import assert from 'node:assert/strict';

// A missing package is valid only before the first upload.
export async function checkPrivatePackage(response, key, repo, before) {
    if (before && response.status === 404) return false;
    assert.equal(
        response.status,
        200,
        key + ' registry lookup returned ' + response.status
    );
    const data = await response.json();
    assert.equal(
        data.repository?.full_name,
        repo,
        key + ' must be linked to ' + repo
    );
    assert.equal(
        data.visibility,
        'private',
        key + ' must be private on GitHub Packages'
    );
    return true;
}
