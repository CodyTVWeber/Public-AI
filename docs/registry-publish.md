# Registry publish

A `v*` tag on this repository publishes installer packages. `workflow_dispatch` packs without publishing when `dry_run` is true.

Workflow: `.github/workflows/release.yml`.

Tag shape: `v` plus major.minor.patch. The workflow writes that number into each installer manifest. A committed non-placeholder version that does not equal the tag fails that registry job.

```sh
git tag v<major>.<minor>.<patch>
git push origin v<major>.<minor>.<patch>
```

Set `packages/public-ai-sync/package.json` `version` to the same number before the tag, or the npm job fails. Other installer manifests may stay placeholders (`0`, three-part zeros, `0-local`).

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

Owner and repository are `CodyTVWeber` and `Public-AI`. Workflow filename is `release.yml` in every form (filename only, not `.github/workflows/`).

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

The job uses `CARGO_REGISTRY_TOKEN` when that secret is set, and OIDC when it is empty.

### RubyGems (`public-ai-install`)

Pending publisher: [RubyGems pending trusted publishers](https://rubygems.org/profile/oidc_pending_trusted_publishers)

| Field | Value |
| --- | --- |
| Owner | `CodyTVWeber` |
| Repository name | `Public-AI` |
| Workflow filename | `release.yml` |
| Environment | `rubygems` |
| Gem name | `public-ai-install` |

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

Actions → release → Run workflow. `dry_run` true (default). `version` is major.minor.patch without a `v`. Jobs pack and skip upload.
