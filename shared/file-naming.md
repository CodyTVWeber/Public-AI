# File naming

Name = `<skill>_<specifics>.<ext>`. `<skill>`: the full directory name of the skill or domain that owns the file. `_` separates it from the specifics, as in `YYYY-MM-DD_slug`. Specifics: kebab-case words, most general to most specific. Applies to every supporting file, not only scripts.

| Kind | Name | Reads as |
|---|---|---|
| Script | `verify-change_capture-before-after.sh` | `verify-change` → capture → before and after |
| Test | `verify-change_check-pyramid.test.sh` | Script name plus `.test` |
| Reference | `verify-change_pyramid.md` | `verify-change` → pyramid |
| Template, asset | `verify-change_pr-body.md` | `verify-change` → PR body |
| Fixture | `learn_chat-transcript-pair-one.jsonl` | `learn` → transcript → pair one |
| Config, list | `review_stages.json` | `review` → stages |
| Generated output | `watch_loop-report.json` | `watch` → loop → report |

## Prefix

- Full skill directory name (`verify-change`, `watch`, `review`). Never shorthand (`verify`), never a synonym
- Sub-skill file: the sub-skill's full name (`review-security_...`)
- Shared by several skills: name it for the domain or concept that owns it, the one place it is documented, never a caller. Decide: where does its doc live? Take that folder's full name. Two owners claim it → lift it ([business-capability-structure](business-capability-structure.md)), then name it for the lifted folder

## Never

| Bad | Why |
|---|---|
| `helper.sh`, `run.sh`, `utils.sh`, `notes.md` | Generic; names no skill or job |
| `capture-before-after.sh` | No skill word |
| `verify-capture-before-after.sh`, `verify-change-capture-before-after.sh`, `verify-change_capture_before_after.sh` | Shorthand skill; hyphen after the skill; underscores in specifics |
| `scripts.sh`, `verify-change.sh`, `references.md` | Restates the directory; adds no specifics |

## Exemptions

Fixed by convention or tooling; never renamed.

| Name | Fixed by |
|---|---|
| `SKILL.md`, `<skill>.md` (`verify-change.md`) | Skill entry and main doc |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `README.md`, `CATALOG.md`, `PRIVACY.md`, `LICENSE`, `docs/glossary.md` | Agent and repo entry files |
| `package.json`, `composer.json`, `.gitignore`, `.github/workflows/*.yml` | Tooling |
| `.mr-size`, `.func-size`, `.privacyallow`, `.languageexempt`, `.dboutcomeexempt`, `repo/root.allow` | Check scripts that read them |
| `kinds.json` in a plan evidence folder | `verify-change` recipe |
| `YYYY-MM-DD_slug.requirements.json` next to a dated plan | [strict-requirements](strict-requirements.md) sidecar |
| `YYYY-MM-DD_slug` docs, plans, and folders | [docs-current-or-dated](docs-current-or-dated.md) |
| `adr/YYYY-MM-DD-<slug>.md` | `align` ADR format |

## Scope

- Applies to new files in any allowed language ([scripting-languages](scripting-languages.md)) or format
- Existing files: rename only when their skill next changes for another reason, in a separate commit, updating every reference. No mass rename
- Enforced by: review
