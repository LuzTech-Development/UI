# GitHub Packages

This workspace publishes exclusively to `https://npm.pkg.github.com`. The npm CLI is a client for that registry. The root project is private and never shipped.

| Package                         | GitHub visibility | Dependency                              |
| ------------------------------- | ----------------- | --------------------------------------- |
| `@luztech-development/ui`       | Private           | No theme dependency                     |
| `@luztech-development/ui-build` | Private           | Required peer at the same version of UI |
| `@luztech-development/ui-theme` | Private           | Standalone CSS                          |

The site imports all three packages through `workspace:*`. Local builds, forks, pull requests and Azure builds need no GitHub Packages token. The source palette remains public under MIT. Package access does not change the [brand license](licensing.md).

## Release a version

1. All three packages belong to one fixed Changesets group. Add a changeset with `pnpm exec changeset` for the affected package. Run `pnpm run version` to apply pending changesets, then `pnpm install` and `pnpm release:check`. Review the three manifests and changelogs together. A theme-only patch also increments UI and UI Build. Commit the release through normal review.
2. Run `pnpm install --frozen-lockfile`, `pnpm run build:tools` and `pnpm verify:release`. The local check checks all three packed manifests offline and installs UI and the theme in isolated directories. CI also checks the archive contents and exercises Astro and React consumers.
3. In Actions, run **GitHub Packages** on **main**. The default `dry-run` runs the checks without registry writes. Choose `publish` to validate all three archives before uploading any of them. The registry accepts one archive at a time. If interrupted, retry on the same commit to skip already published versions. Neither a merge nor a tag triggers publication.
4. Keep all three packages **Private**. The manifests and Changesets use `restricted`. The workflow checks existing packages before any upload and rejects public or internal visibility, including on retries. A missing package is allowed only during preflight.

## Verify installed versions without publishing

In Actions, select **GitHub Packages**, choose a branch in this repository with the published versions and run `verify`. This operation skips the build and publish jobs. Only the consumer job runs, with `contents: read` and `packages: read`. Publication remains limited to `main`.

The consumer checks the GitHub repository link and private visibility for each package. It installs each exact version outside the workspace with an empty cache and checks every export. It exercises UI locale parsing, loads a UI Build preset, checks the required UI peer and compares theme CSS byte for byte. The registry visibility reported by GitHub is authoritative. The original UI and UI Build 0.1.0 archives were published with a public access hint but are private on GitHub. No replacement upload is needed.

The workflow uses the repository's `GITHUB_TOKEN`. The organization must allow private package creation. For an existing package, confirm the linked repository is `LuzTech-Development/UI`. If automatic inheritance is disabled, grant this repository **Write** under **Manage Actions access** for releases. Grant **Read** to additional consuming repositories only when needed. The consumer job has a separate read-only token.

## Install in another project

All three packages require authentication and read access. Grant the consuming repository access to each package it needs, including UI when using UI Build. Commit this scope mapping in the consuming project's `.npmrc` and keep credentials out of source control.

```ini
@luztech-development:registry=https://npm.pkg.github.com
```

For local use, authenticate with a classic GitHub personal access token with `read:packages` and access to the requested packages.

```sh
npm login --scope=@luztech-development --registry=https://npm.pkg.github.com --auth-type=legacy
VERSION=0.1.0
npm install --save-exact "@luztech-development/ui@$VERSION"
npm install --save-dev --save-exact "@luztech-development/ui-build@$VERSION"
# Optional color overrides
npm install --save-exact "@luztech-development/ui-theme@$VERSION"
```

In GitHub Actions grant `contents: read` and `packages: read`, configure `actions/setup-node` with the GitHub registry and scope, and pass `github.token` as `NODE_AUTH_TOKEN` only to the install step.

See GitHub's [npm registry guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry) and [package permissions](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility).
