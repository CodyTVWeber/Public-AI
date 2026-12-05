# Ecosystem installers

Date: 2026-12-05
**Branch:** `cursor/ecosystem-installers-617f`
**Status:** planned

## Context

Issue: https://github.com/CodyTVWeber/Public-AI/issues/45

Align: `docs/align/ecosystem-installers/` (uncommitted). `Aligned: yes`. The human asked for download installers in more ecosystems, kept the tracked-copy command, and kept the npm package. This turn ships the source and a local proof. Publishing waits.

`assess.sh`: size medium, vagueness medium, no UI.

Read from: `origin/main` `16ec0168c42180a04760d8500664766b42063f9b`.

Monitoring skipped: nothing in this change deploys.

## Terms

| Term | Meaning |
| --- | --- |
| pack | Rules, skills, scripts, and entry files this repo installs into another repo. See [Glossary](../../../glossary.md) |
| download | Gitignored `.public-ai/` plus root links. Code name: sync |
| installer | A package or Bash script whose job is the download |
| tracked copy | Files `repo/setup-repo/scripts/bootstrap.sh --apply` commits into the consumer |
| consumer | The other repo |

## Decisions

Folded from the align ADRs (accepted, uncommitted):

| Decision | Choice | Rejected |
| --- | --- | --- |
| Download implementation | Each installer execs `packages/public-ai-sync/bin/sync.mjs` through one Bash launcher | A second sync written in Python, PHP, Java, Go, Rust, Ruby, or C# |
| Other-language files | Only the file that tool needs to start the launcher, listed in `.languageexempt` | A full program in that language |
| Tracked copy | `bootstrap.sh` stays the only tracked-copy command | A copy mode on the new installers |
| Gradle | Resolves the Maven package. No Gradle file is committed | A committed Gradle build (Groovy or Kotlin) |
| npm | `public-ai-sync` behavior stays | A new npm design |
| Publish | No registry workflow in this change | PyPI, Packagist, Maven Central, crates, RubyGems, NuGet |

## Why this approach

[scripting-languages](../../../../shared/scripting-languages.md) allows Bash and JavaScript for program logic. `packages/public-ai-sync/bin/sync.mjs` already fetches, swaps `.public-ai/`, links boot paths, and gitignores what it created (`lib/run.mjs` `sync`). A launcher that sets `PUBLIC_AI_SYNC_ROOT` and execs that file keeps one behavior. `loadConfig` already reads `PUBLIC_AI_SYNC_SOURCE` and `PUBLIC_AI_SYNC_ROOT`.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| launcher | One Bash command that runs the existing sync in a consumer root | support ~60 | none | `packages/public-ai-sync/bin/install-public-ai.sh` |
| packages | A thin front door per ecosystem that execs the launcher | app ~300, support ~80 | launcher | `packages/public-ai-python/**`, `packages/public-ai-composer/**`, `packages/public-ai-maven/**`, `packages/public-ai-go/**`, `packages/public-ai-cargo/**`, `packages/public-ai-gem/**`, `packages/public-ai-dotnet/**`, `.languageexempt`, `.privacyexempt` |
| proof | Scratch-repo proof for every door, plus the bootstrap and npm checks | support ~250 | packages | `packages/public-ai-sync/test/ecosystem-install.test.sh` |
| doors | Root and setup-repo docs name the commands | docs ~50 | packages | `README.md`, `repo/setup-repo/README.md`, `repo/setup-repo/SKILL.md` |

`proof` is the atdd role. The plan-folder recipe is the script role. `launcher`, `packages`, and `doors` are the feature role, in that order.

## Concrete steps

### launcher

1. Add `packages/public-ai-sync/bin/install-public-ai.sh`. Consumer root is argument 1, else `PUBLIC_AI_SYNC_ROOT`, else the working directory. Export `PUBLIC_AI_SYNC_ROOT` to that path. Exec `node` on the sibling `sync.mjs`. Leave every `PUBLIC_AI_SYNC_*` variable already in the environment alone, including `PUBLIC_AI_SYNC_SOURCE`.
2. Missing `node`, or a missing sibling `sync.mjs`: print `public-ai-install:` and the missing name on stderr, exit non-zero, and do not create `.public-ai/`.
3. Do not change `bin/sync.mjs`, `lib/`, or the `postinstall` / `prepare` scripts in `packages/public-ai-sync/package.json`.

### packages

4. Every front door finds the launcher in this order: `$PUBLIC_AI_DIR/packages/public-ai-sync/bin/install-public-ai.sh` when `PUBLIC_AI_DIR` is set; else walk parents of the entry file for that same relative path; else print `public-ai-install: set PUBLIC_AI_DIR to a checkout of this pack` and exit non-zero.
5. The command name on PATH, where the tool has one, is `public-ai-install`. The npm bin stays `public-ai-sync`.
6. `packages/public-ai-python`: a project manifest and one module whose console script execs the launcher. Create `.languageexempt` with `^packages/public-ai-python/.*\.py$`. No other Python file.
7. `packages/public-ai-composer`: `composer.json` whose bin is a Bash file. No PHP file. `post-install-cmd` runs that file with the consumer as the working directory.
8. `packages/public-ai-maven`: a pom, packaging `pom`, whose exec goal runs the launcher and takes the consumer directory as a property. No Java file. Maven's required version element is a local stand-in. Add `version ^packages/public-ai-maven/` to `.privacyexempt`, the same kind of line `packages/public-ai-sync/` already has. Do not put a three-part release number in the plan or the docs.
9. `packages/public-ai-go`: `go.mod` and one `main` that execs the launcher with the consumer argument. Exempt `^packages/public-ai-go/.*\.go$`.
10. `packages/public-ai-cargo`: a manifest and one `main` that execs the launcher. Exempt `^packages/public-ai-cargo/.*\.rs$`. If the manifest must carry a version field, add `version ^packages/public-ai-cargo/` to `.privacyexempt`.
11. `packages/public-ai-gem`: a gemspec and one executable named `public-ai-install`. RubyGems loads that file as Ruby, so the file is Ruby and only execs the Bash launcher. Exempt `^packages/public-ai-gem/bin/public-ai-install$`. If the gemspec must carry a version field, add `version ^packages/public-ai-gem/` to `.privacyexempt`.
12. `packages/public-ai-dotnet`: a project file whose `InstallPublicAi` target execs the launcher. Property for the consumer directory. No C# file. If the project file must carry a version element, add `version ^packages/public-ai-dotnet/` to `.privacyexempt`.
13. Do not commit a Gradle build. The proof writes one in a temp directory. It resolves the Maven coordinates from a temp local repo populated by the Maven package, then runs the same launcher.

### proof

14. Add `packages/public-ai-sync/test/ecosystem-install.test.sh`. Source fixture: `test-consumer/ai-source` (`rules/sample.md`, `skills/demo/SKILL.md`). Set `PUBLIC_AI_DIR` to the repo root and `PUBLIC_AI_SYNC_SOURCE` to that fixture.
15. For each of Bash, Python, PHP, Maven, Gradle, Go, Rust, Ruby, and .NET: a new scratch git repo, run that door's command, then assert `.public-ai/rules/sample.md` matches the fixture, `.public-ai/skills/demo/SKILL.md` exists, and root `rules` and `skills` are links to those paths.
16. For each door again: a scratch repo that already has a real `rules` file with a fixed marker. After the command, that file is byte-identical, `skills` is a link, and `git check-ignore` matches `.public-ai` and `skills`.
17. Run `repo/setup-repo/scripts/bootstrap.sh --plan` on a scratch git repo. Assert the JSON `steps` include an action `create` or `merge` whose `path` contains `rules`.
18. Run `packages/public-ai-sync/test/public-ai-sync-consumer.test.sh` and require exit 0.
19. Assert this branch adds no file under `.github/workflows` whose name or body is a registry publish. The existing `public-ai-sync-bump.yml` stays.
20. A missing CLI prints `public-ai-install: missing <command>` and fails that door. Do not skip a door.

### doors

21. In the root README "On a machine" table, add a row per door with the local command and `PUBLIC_AI_DIR` set to this checkout. Keep the npm row and the bootstrap row.
22. In `repo/setup-repo/README.md` fast start, one sentence: the other doors exec the same sync; bootstrap remains the tracked copy.
23. In `repo/setup-repo/SKILL.md` Distribution, one row per door. The bootstrap row stays.

### recipe

24. `docs/plans/2026/12/2026-12-05_ecosystem-installers/verify.sh` runs the ecosystem test and the existing consumer test. Stdout goes to `out/`. `evidence.md` lists the claims.

## Risks

- (non-blocking) Registry names for a later publish are unset
- (non-blocking) The proof needs Node plus the ecosystem CLIs on PATH. A missing CLI fails that door by name

## Acceptance criteria

- AC-1: A scratch git repo for each of Python, PHP, Maven, Gradle, Bash, Go, Rust, Ruby, and .NET, after its installer runs, has `.public-ai/` filled from the fixture and root links `rules` and `skills`
- AC-2: Those new paths are gitignored, and a real `rules` file that was already there is unchanged
- AC-3: `repo/setup-repo/scripts/bootstrap.sh --plan` on a scratch repo still describes a tracked copy of the rules
- AC-4: `npm install` in `test-consumer/` still fills `.public-ai/` from its fixture
- AC-5: The change adds no workflow that publishes the new packages

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | each scratch repo shows `.public-ai/rules`, `.public-ai/skills`, and root links `rules` and `skills` | atdd |
| system | critical | AC-2 | git ignores the new paths, and a pre-existing `rules` file is byte-identical | atdd |
| api | happy | AC-3 | `repo/setup-repo/scripts/bootstrap.sh --plan` lists tracked rule files | atdd |
| api | happy | AC-4 | the existing public-ai-sync consumer test exits 0 | atdd |
| system | happy | AC-5 | the diff adds no registry publish workflow for the new packages | script |

## Out of scope

- Publishing these packages to a registry
- Changing `public-ai-sync` install behavior
- A copy mode on the new installers
- Replacing setup-repo bootstrap
- Reimplementing fetch, link, or gitignore in another language
