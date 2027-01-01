# Public AI

[![npm](https://img.shields.io/npm/v/public-ai-sync?logo=npm&label=npm)](https://www.npmjs.com/package/public-ai-sync)
[![PyPI](https://img.shields.io/pypi/v/public-ai-python?logo=pypi&label=pypi)](https://pypi.org/project/public-ai-python/)
[![crates.io](https://img.shields.io/crates/v/public-ai-install?logo=rust&label=crates.io)](https://crates.io/crates/public-ai-install)
[![RubyGems](https://img.shields.io/gem/v/public-ai-install?logo=rubygems&label=rubygems)](https://rubygems.org/gems/public-ai-install)
[![NuGet](https://img.shields.io/nuget/v/PublicAiInstall?logo=nuget&label=nuget)](https://www.nuget.org/packages/PublicAiInstall)
[![Maven Central](https://img.shields.io/maven-central/v/io.github.codytvweber/public-ai-maven?label=maven)](https://central.sonatype.com/artifact/io.github.codytvweber/public-ai-maven)
[![Packagist](https://img.shields.io/packagist/v/public-ai/installer?logo=composer&label=packagist)](https://packagist.org/packages/public-ai/installer)
[![release](https://github.com/CodyTVWeber/Public-AI/actions/workflows/release.yml/badge.svg)](https://github.com/CodyTVWeber/Public-AI/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2F9E8F)](LICENSE)

Agent skills, rules, and the checks behind them, for anyone who wants an AI to carry an idea through a pull request and a live result. Install the pack into a repository, or open this checkout and name a skill.

## In production

Public AI is more than a demo. It's the AI software factory running a real small business's live app. Requests from the business owner become tickets, and the pipeline carries each one through planning, building, review, deploy, and verification on the live site. Small, low-risk changes merge on their own. Risky ones are split into small reversible steps, and everything ships locked down by default. The same skills, rules, and checks you install here do that work every day.

## Quick start

npm copies this pack into the consumer. Every other door runs [`packages/public-ai-sync/bin/install-public-ai.sh`](packages/public-ai-sync/bin/install-public-ai.sh). That script lives in the pack: set `PUBLIC_AI_DIR` to a checkout of this repo when the door is not already inside one. The consumer argument is a directory. Omit it and the door uses the working directory.

### npm — `public-ai-sync`

```sh
npm install --save-dev public-ai-sync
npx public-ai-sync
```

`postinstall` and `prepare` run the sync. After that, [wire the consumer](packages/public-ai-sync/README.md#wire-a-consumer).

### User home — `public-ai-user`

```sh
npm install -g public-ai-sync
public-ai-user
```

Links this pack's skills into `~/.agents/skills`, `~/.claude/skills`, `~/.cursor/skills`, and `~/.grok/skills`, and installs the user rules as the generated `~/.claude/rules/public-ai.md` and `~/.gemini/AGENTS.md`. A user `~/.claude/CLAUDE.md` and your own skills stay untouched (reported `kept`). `--check` prints the plan, refreshes the cached pack (`~/.public-ai/src`) when it is behind main, and writes no home links. A global install skips the consumer sync. Detail: [Agent setup](repo/ai-setup/README.md).

### PyPI — `public-ai-python`

```sh
pip install public-ai-python
PUBLIC_AI_DIR=<checkout> public-ai-install <consumer>
```

### crates.io — `public-ai-install`

```sh
cargo install public-ai-install
PUBLIC_AI_DIR=<checkout> public-ai-install <consumer>
```

### RubyGems — `public-ai-install`

```sh
gem install public-ai-install
PUBLIC_AI_DIR=<checkout> public-ai-install <consumer>
```

### NuGet — `PublicAiInstall`

```sh
dotnet add package PublicAiInstall
PUBLIC_AI_DIR=<checkout> dotnet msbuild -t:InstallPublicAi -p:PublicAiConsumerDir=<consumer>
```

From this checkout, the same target is `dotnet msbuild packages/public-ai-dotnet/PublicAiInstall.csproj -t:InstallPublicAi -p:PublicAiConsumerDir=<consumer>`.

### Maven Central — `io.github.codytvweber:public-ai-maven`

```sh
PUBLIC_AI_DIR=<checkout> mvn -f packages/public-ai-maven/pom.xml exec:exec -DpublicAiConsumerDir=<consumer>
```

### Packagist — `public-ai/installer`

```sh
composer require public-ai/installer
public-ai-install <consumer>
```

The package bin is `public-ai-install`. In this repository, `composer install` runs that bin with no argument.

### Go

```sh
go install github.com/CodyTVWeber/Public-AI/packages/public-ai-go@v<major>.<minor>.<patch>
PUBLIC_AI_DIR=<checkout> public-ai-go <consumer>
```

There is no Gradle plugin. Resolve `io.github.codytvweber:public-ai-maven`, then run the Bash launcher with `PUBLIC_AI_DIR` set.

Tracked copies, without npm: [`repo/setup-repo`](repo/setup-repo/README.md).

```sh
repo/setup-repo/scripts/detect-repo.sh <repo>
repo/setup-repo/scripts/bootstrap.sh <repo>
```

`bootstrap.sh` prints a plan and writes nothing. `--apply` installs.

## How it works

Pack embodiment (learnings land as rules, skills, references, scripts): [knowledge-model](shared/knowledge-model.md#pack-embodiment).

Default chain and shorter spans: [change-pipeline](shared/change-pipeline.md). Unsure which skill: [`/start-here`](start-here/SKILL.md). Every name: [CATALOG.md](CATALOG.md).

<p align="center">
  <img src="the-line.svg" alt="Flywheel of eight skills in three zones: Upstream (discover, intake, request, Align), Kanban (Plan, Implement, Review, Verify, Watch, Deploy under a WIP limit), and Bridge (Monitor). Results return as the next input. A failing check returns to Implement. Stages do not skip." width="100%" />
</p>

A failing check returns to Implement. Review and Monitor are read-only. Verify puts proof on the pull request. Watch does not merge.

npm sync fills `.public-ai/`, links the boot paths at the consumer root, rewrites the managed `.gitignore` block, installs git hooks when the consumer has none of its own, and adds `public-ai:*` scripts. Default paths include `rules`, `skills`, `AGENTS.md`, `PRIVACY.md`, and `scripts`. Detail: [public-ai-sync](packages/public-ai-sync/README.md).

| Stage | Skill | You end with |
| --- | --- | --- |
| Align | [`/align`](development/plan/align/SKILL.md) | Agreed docs under `docs/align/<topic>/` |
| Plan | [`/plan`](development/plan/write-plan/SKILL.md) | A plan file and a draft pull request |
| Implement | [`/implement`](development/build/implement/SKILL.md) | Code, tests, and the pull request |
| Review | [`/review`](development/review/review/SKILL.md) | A verdict |
| Verify | [`/verify`](development/build/verify-change/SKILL.md) | Proof on the pull request |
| Watch | [`/watch`](development/ship/watch/SKILL.md) | Pipeline state. It does not merge |
| Deploy | [`/deploy`](development/ship/deploy/SKILL.md) | Proof the change is live |
| Monitor | [`/monitor`](development/ship/monitor/SKILL.md) | A verdict on the live change |

## Layout

| Path | Holds |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Agent rules. [`CLAUDE.md`](CLAUDE.md) and [`GEMINI.md`](GEMINI.md) only redirect here |
| [shared/](shared/README.md) | Canonical rules. A consumer links this tree as `rules/` |
| [CATALOG.md](CATALOG.md) | Every skill, one row |
| `.agents/skills/`, `.claude/skills/`, `.cursor/skills/` | Relative symlink per skill, onto the authored folder, so agents in this checkout load it |
| [development/](development/README.md) | The turn: plan, build, review, ship |
| [engineering/](engineering/README.md) | Design and debugging |
| [understand/](understand/README.md) | Explain, search, and track what exists |
| [writing/](writing/README.md) | Outbound text and recorded speech |
| [life/](life/README.md) | Personal planning |
| [repo/](repo/README.md) | Guardrails, [`setup-repo`](repo/setup-repo/SKILL.md), risk policy |
| [experimental/](experimental/README.md) | Opt-in. Not a floor |
| [start-here/](start-here/SKILL.md) | Routes a task to one skill |
| [packages/](packages/public-ai-sync/README.md) | The registry installers |
| [docs/](docs/glossary.md) | Glossary, plans, and [registry publish](docs/registry-publish.md) |
| [site/](site/index.html) | The Pages site |
| [test-consumer/](test-consumer/README.md) | Fixture consumer for the sync tests |

## Customize

Edit [AGENTS.md](AGENTS.md). Put a rule in [shared/](shared/README.md); that is the tree a consumer links as `rules/`. Do not edit [`CLAUDE.md`](CLAUDE.md) or [`GEMINI.md`](GEMINI.md).

Narrow an npm install with `publicAiSync` in the consumer `package.json` (`source`, `ref`, `target`, `paths`). Env wins: `PUBLIC_AI_SYNC_SOURCE`, `PUBLIC_AI_SYNC_REF`, `PUBLIC_AI_SYNC_TARGET`, `PUBLIC_AI_SYNC_PATHS`. Omit `paths` for the full default list.

Add a skill under its domain folder, one row in [CATALOG.md](CATALOG.md), then `node repo/install-self-skills.mjs`. Terms: [docs/glossary.md](docs/glossary.md). This is a public repository: [privacy](repo/PRIVACY.md). Checks: `repo/run-all.sh`.

## Release

A daily schedule (Monday through Saturday, 12:00 UTC) bumps one shared version when pack paths changed since the last `v*` tag, tags that version, publishes every installer registry, and creates a GitHub Release from [`.github/workflows/release.yml`](.github/workflows/release.yml). `workflow_dispatch` runs the same path. Packagist and the Go module follow that tag; they have no publish job. Full account: [docs/registry-publish.md](docs/registry-publish.md).

## Mission

This work honors God: "Whatever you do, work heartily, as for the Lord and not for men" ([Colossians 3:23](https://www.biblegateway.com/passage/?search=Colossians+3%3A23&version=ESV)); "whether you eat or drink, or whatever you do, do all to the glory of God" ([1 Corinthians 10:31](https://www.biblegateway.com/passage/?search=1+Corinthians+10%3A31&version=ESV)).

God loves you. Jesus died for our sins and rose again, and whoever trusts in Him has eternal life. Come know Jesus: [John 3:16-17](https://www.biblegateway.com/passage/?search=John+3%3A16-17&version=ESV).
