# File naming

Name = `<skill>-<specifics>.<ext>`. First word: the skill or domain that owns the file. Then kebab-case words, most general to most specific. Applies to every supporting file, not only scripts.

| Kind | Name | Reads as |
|---|---|---|
| Script | `verify-capture-before-after.sh` | `verify` stage → capture → before and after |
| Test | `verify-check-pyramid.test.sh` | Script name plus `.test` |
| Reference | `verify-pyramid.md` | `verify` → pyramid |
| Template, asset | `verify-pr-body.md` | `verify` → PR body |
| Fixture | `learn-chat-transcript-pair-one.jsonl` | `learn` → transcript → pair one |
| Config, list | `review-stages.json` | `review` → stages |
| Generated output | `watch-loop-report.json` | `watch` → loop → report |

## Prefix

- Use the repo's own word for the skill: its directory name (`watch`, `review`), or the shorthand the repo already speaks (`verify` for `verify-change`). Never a synonym
- Sub-skill file: the sub-skill name (`review-security-...`)
- Shared by several skills: name it for the domain or concept that owns it, the one place it is documented, never a caller. Decide: where does its doc live? Take that folder's term. Two owners claim it → lift it ([business-capability-structure](business-capability-structure.md)), then name it for the lifted folder

## Never

| Bad | Why |
|---|---|
| `helper.sh`, `run.sh`, `utils.sh`, `notes.md` | Generic; names no skill or job |
| `capture-before-after.sh` | No skill word |
| `scripts.sh`, `verify.sh`, `references.md` | Restates the directory; adds no specifics |

## Exemptions

Fixed by convention or tooling; never renamed.

| Name | Fixed by |
|---|---|
| `SKILL.md`, `<skill>.md` (`verify-change.md`) | Skill entry and main doc |
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `README.md`, `CATALOG.md`, `PRIVACY.md`, `LICENSE`, `docs/glossary.md` | Agent and repo entry files |
| `package.json`, `composer.json`, `.gitignore`, `.github/workflows/*.yml` | Tooling |
| `.mr-size`, `.func-size`, `.privacyallow`, `.languageexempt`, `.dboutcomeexempt` | Check scripts that read them |
| `kinds.json` in a plan evidence folder | `verify-change` recipe |
| `YYYY-MM-DD_slug` docs, plans, and folders | [docs-current-or-dated](docs-current-or-dated.md) |
| `adr/YYYY-MM-DD-<slug>.md` | `align` ADR format |

## Scope

- Applies to new files in any allowed language ([scripting-languages](scripting-languages.md)) or format
- Existing files: rename only when their skill next changes for another reason, in a separate commit, updating every reference. No mass rename
- Enforced by: review
