# Registry publish

One workflow, `.github/workflows/release.yml`, publishes every installer registry at one shared version.

## Triggers

| Event | What runs |
| --- | --- |
| Daily schedule, Monday through Saturday, `0 12 * * 1-6` (12:00 UTC) | When pack paths changed since the last `v*` tag: bump every installer manifest, tag `v<version>`, publish, create a GitHub Release. No pack-path commits: skip with no tag and no release |
| Push of a `v*` tag | Publish that version and create a GitHub Release when one is missing |
| `workflow_dispatch` | `dry_run` true (default): pack. `dry_run` false: the daily bump, tag, publish, and GitHub Release path |

Pack paths live in `packages/public-ai-sync/scripts/pack-paths.mjs`: the public-ai-sync default trees plus `packages`, excluding the version fields bump writes and `packages/public-ai-sync/test`. A `GITHUB_TOKEN` tag push does not start a second run; the schedule and `workflow_dispatch` jobs publish in the same workflow after they push the tag.

One workflow file (not a reusable caller) so npm trusted publishing matches a single filename. npm documents that `workflow_call` and `workflow_dispatch` validate the **calling** workflow filename, not the file that runs `npm publish`.

## GitHub Release

Each published tag gets a GitHub Release. Notes list merged pull requests since the previous `v*` tag, grouped by conventional prefix (`feat`, `fix`, `refactor`, `docs`, `chore`), plus registry links. `packages/public-ai-sync/scripts/release-notes.mjs` writes those notes and runs `gh release create` with the workflow `GITHUB_TOKEN`.

## Shared version

The bump job takes the highest major.minor.patch among:

- committed installer manifests, skipping placeholders (`0`, `0.0.0`, `0-local`)
- git tags `v*` and `public-ai-sync-v*`

then patch-increments. npm `public-ai-sync` is the floor that is already on the registry; the shared number never goes backwards relative to that. Composer and Go have no version field; Packagist and Go modules follow the `v*` tag.

A committed non-placeholder that does not equal the tag fails that registry job. After a bump commit, every installer manifest equals the tag.

```sh
git tag v<major>.<minor>.<patch>
git push origin v<major>.<minor>.<patch>
```

`workflow_dispatch` `version` is major.minor.patch without a `v`. When set, it must match committed non-placeholder manifests. When empty, the committed npm version is used.

## GitHub environments

Create one environment per publish job. Names must match the workflow and the trusted-publisher forms:

| Environment | Job |
| --- | --- |
| `pypi` | pypi |
| `npm` | npm |
| `crates-io` | crates-io |
| `rubygems` | rubygems |
| `nuget` | nuget |
| `maven-central` | maven-central |

## Trusted publishers

Owner and repository are `CodyTVWeber` and `Public-AI`. Workflow filename is `release.yml` in every form (filename only, not `.github/workflows/`). npm trusted publishing binds that filename and the job environment; existing publisher rows cannot be edited, only replaced.

### PyPI (`public-ai-python`)

Pending publisher: [PyPI publishing](https://pypi.org/manage/account/publishing/)

| Field | Value |
| --- | --- |
| Owner | `CodyTVWeber` |
| Repository name | `Public-AI` |
| Workflow name | `release.yml` |
| Environment | `pypi` |
| PyPI project name | `public-ai-python` |

### npm (`public-ai-sync`)

Package settings → Trusted Publisher. Allow `npm publish` for this publisher.

| Field | Value |
| --- | --- |
| Organization or user | `CodyTVWeber` |
| Repository | `Public-AI` |
| Workflow filename | `release.yml` |
| Environment name | `npm` |

### crates.io (`public-ai-install`)

Trusted publishing works after the crate exists. Crate settings → Trusted Publishing.

| Field | Value |
| --- | --- |
| Repository owner | `CodyTVWeber` |
| Repository name | `Public-AI` |
| Workflow filename | `release.yml` |
| Environment | `crates-io` |

Crate creation (API token, then delete the secret after the crate exists):

```sh
gh secret set CARGO_REGISTRY_TOKEN --env crates-io
```

Upload uses `CARGO_REGISTRY_TOKEN` when that secret is set. When the token is empty, upload uses OIDC if `PUBLISH_CRATES_IO` is `true`. Otherwise the job skips upload.

### RubyGems (`public-ai-install`)

Pending publisher: [RubyGems pending trusted publishers](https://rubygems.org/profile/oidc_pending_trusted_publishers)

| Field | Value |
| --- | --- |
| Owner | `CodyTVWeber` |
| Repository name | `Public-AI` |
| Workflow filename | `release.yml` |
| Environment | `rubygems` |
| Gem name | `public-ai-install` |
| RubyGems account ID | `257491` |

The credentials step passes `owner` to `rubygems/configure-rubygems-credentials` when exchanging the OIDC token. RubyGems.org rejects a first push of a gem that does not exist yet unless that input is this account's immutable ID from the Pending Trusted Publishers page. The workflow uses `vars.RUBYGEMS_OWNER` when set, else `257491`.

A pending publisher expires after about 12 hours. Create it again if that window ends before the first push.

### NuGet (`PublicAiInstall`)

[NuGet trusted publishing](https://www.nuget.org/account/TrustedPublishing)

| Field | Value |
| --- | --- |
| Repository Owner | `CodyTVWeber` |
| Repository | `Public-AI` |
| Workflow File | `release.yml` |
| Environment | `nuget` |

The job logs in as NuGet user `CodyTVWeber`.

### Maven Central (`io.github.codytvweber:public-ai-maven`)

No OIDC. Namespace `io.github.codytvweber`. Signing key fingerprint `71EF06477FC783C9F395A3E86E04CE62D74CA032`.

```sh
gh secret set MAVEN_CENTRAL_USERNAME --env maven-central
gh secret set MAVEN_CENTRAL_PASSWORD --env maven-central
gh secret set MAVEN_GPG_PRIVATE_KEY --env maven-central
gh secret set MAVEN_GPG_PASSPHRASE --env maven-central
```

Each command reads the value from stdin. `MAVEN_CENTRAL_USERNAME` and `MAVEN_CENTRAL_PASSWORD` are the Central Portal user token pair. `MAVEN_GPG_PRIVATE_KEY` is the armored private key. `MAVEN_GPG_PASSPHRASE` is that key's passphrase.

The job skips upload when any of those four secrets is empty. A notice lists the empty names.

## Skip when a credential is missing

Each registry job packs. Upload runs only when that registry is enabled. A skip writes `::notice` and job output `result=skipped`. The job succeeds, so a missing credential does not fail the run. A failed upload still fails that job. Registry jobs do not depend on each other.

GitHub does not report whether a trusted publisher exists. Catching an OIDC token-exchange error would also hide a mistyped publisher. OIDC jobs therefore use a repository or environment variable set to the string `true`. Any other value, including empty, skips upload.

| Variable | Job |
| --- | --- |
| `PUBLISH_PYPI` | pypi |
| `PUBLISH_NPM` | npm |
| `PUBLISH_CRATES_IO` | crates-io (OIDC path) |
| `PUBLISH_RUBYGEMS` | rubygems |
| `PUBLISH_NUGET` | nuget |

```sh
gh variable set PUBLISH_PYPI --env pypi --body true
gh variable set PUBLISH_NPM --env npm --body true
gh variable set PUBLISH_CRATES_IO --env crates-io --body true
gh variable set PUBLISH_RUBYGEMS --env rubygems --body true
gh variable set PUBLISH_NUGET --env nuget --body true
```

`vars.NAME` reads the environment variable when the job has that environment, then the repository variable.

crates.io: token secret, else `PUBLISH_CRATES_IO=true` for OIDC, else skip.

Maven Central: skip when any of `MAVEN_CENTRAL_USERNAME`, `MAVEN_CENTRAL_PASSWORD`, `MAVEN_GPG_PRIVATE_KEY`, or `MAVEN_GPG_PASSPHRASE` is empty.

The `summary` job writes a table of `publish`, `skipped`, `dry-run`, or `failed` per registry.

## Packagist (`public-ai/installer`)

No publish job. Submit [Packagist](https://packagist.org/packages/submit) with repository URL:

```
https://github.com/CodyTVWeber/Public-AI
```

Packagist reads root `composer.json` and follows later `v*` tags.

## Go (`github.com/CodyTVWeber/Public-AI/packages/public-ai-go`)

No publish job. The `v*` tag is the module version:

```sh
go install github.com/CodyTVWeber/Public-AI/packages/public-ai-go@v<major>.<minor>.<patch>
```

## Dry run

Actions → release → Run workflow. `dry_run` true (default). `version` is major.minor.patch without a `v`, or empty to use the committed npm version. Jobs pack and skip upload. Set `dry_run` false to run the daily bump, tag, publish, and GitHub Release path.
