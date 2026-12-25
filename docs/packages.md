# GitHub Packages

This workspace publishes exclusively to `https://npm.pkg.github.com`. The npm CLI is a client for that registry. The root project is private and never shipped.

| Package                         | GitHub visibility | Dependency                    |
| ------------------------------- | ----------------- | ----------------------------- |
| `@luztech-development/ui`       | Public            | No theme dependency           |
| `@luztech-development/ui-build` | Public            | Required peer at the same version of UI |
| `@luztech-development/ui-theme` | Private           | Standalone CSS                |

The site imports the theme through `workspace:*`. Local builds, forks, pull requests and Azure builds need no GitHub Packages token. The source palette remains public under MIT. Package access does not change the [brand license](licensing.md).

## Release a version

1. All three packages belong to one fixed Changesets group. Add a changeset with `pnpm exec changeset` for the affected package. Run `pnpm run version` to apply pending changesets, then `pnpm install` and `pnpm release:check`. Review the three manifests and changelogs together. A theme-only patch also increments UI and UI Build. Commit the release through normal review.
2. Run `pnpm install --frozen-lockfile`, `pnpm run build:tools` and `pnpm verify:release`. The local check inspects the packed manifests, simulates all three uploads and installs the theme in an isolated directory. CI also checks the archive contents and exercises Astro and React consumers.
3. In Actions, run **GitHub Packages** on **main**. The default `dry-run` runs the checks without registry writes. Choose `publish` to validate all three archives before uploading any of them. The registry accepts one archive at a time. If interrupted, retry on the same commit to skip already published versions. Neither a merge nor a tag triggers publication.
4. On the first release, GitHub defaults to private visibility. In the organization's Packages list, open **Package settings** for **ui** and **ui-build** individually and change visibility to **Public** if needed. Confirm the name first. Making a package public is irreversible. Leave **ui-theme** private.
5. The separate consumer job checks GitHub visibility and repository linkage, then installs the pinned version with a fresh cache using only `packages: read`. It resolves all exports and compares installed theme CSS byte for byte. If visibility or permissions need adjustment after upload, run `verify` on main to check the full group. Do not republish that version.

The workflow uses the repository's `GITHUB_TOKEN`. The organization must allow private package creation. For an existing package, confirm the linked repository is `LuzTech-Development/UI`. If automatic inheritance is disabled, grant this repository **Write** under **Manage Actions access** for releases. Grant **Read** to additional consuming repositories only when needed. The consumer job has a separate read-only token.

## Install in another project

Even public packages on GitHub's npm registry require authentication. Commit this scope mapping in the consuming project's `.npmrc` and keep credentials out of source control.

```ini
@luztech-development:registry=https://npm.pkg.github.com
```

For local use, authenticate with a classic GitHub personal access token with `read:packages` and access to the requested packages.

```sh
npm login --scope=@luztech-development --registry=https://npm.pkg.github.com --auth-type=legacy
npm install --save-exact @luztech-development/ui
npm install --save-dev --save-exact @luztech-development/ui-build
# Only for authorized projects
npm install @luztech-development/ui-theme
```

In GitHub Actions grant `contents: read` and `packages: read`, configure `actions/setup-node` with the GitHub registry and scope, and pass `github.token` as `NODE_AUTH_TOKEN` only to the install step.

See GitHub's [npm registry guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry) and [package permissions](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility).
