# Glossary

Overloaded terms in this pack. One meaning per row. Rule: [glossary-overloaded-terms](../shared/glossary-overloaded-terms.md).

## AI files

Files that support, shape, and enforce how the AI behaves.

| Scope | Means |
|---|---|
| This pack | Instruction and enforcement together. Instruction: rules, skills, entry files (`AGENTS.md`, vendor redirects), prompts, templates, catalogs. Enforcement: hooks (adapters and settings), linting (analyzers, git hooks, CI), privacy and size gates |
| Density | The same files as a writing surface: short, one-screen, skim-able |
| Casual | Files the AI generated. Not this term |

Kinds: **rules** (always-on floors), **skills** (procedures), **hooks** (when a check fires; adapters and settings fold in), **linting** (scripts that fail a miss; CI is the same scripts later). Enforcement is the skeleton those files wrap ([muscles-and-skeleton](../shared/muscles-and-skeleton.md)).

Not AI files: product code, plan docs, tests of the checks, install records (`.ai/guardrails.json`).

Misleading names: **AI guardrails** as a synonym (drops skills; the setup-repo heading is the floors). **Agent files** in `AGENTS.md` means vendor redirects, not this set.

## AI guardrails

| Scope | Means |
|---|---|
| setup-repo / AGENTS section | Installed floors: rules, analyzer, git and agent hooks, CI, the pasted AGENTS heading |
| Narrow | The enforcement half of AI files (hooks, lint, CI) named as if it were the whole |
| Casual | The whole of AI files. Use **AI files** |

## Agent files

| Scope | Means |
|---|---|
| AGENTS.md pointers | Vendor entry files that only redirect (`CLAUDE.md`, `GEMINI.md`) |
| Casual | AI files. Use **AI files** |

## Dark page

| Scope | Means |
|---|---|
| Shipping | A hidden page or developer menu where a UI feature is proven, then moved to the user-facing place |
| Casual | A dark color theme. Say **dark mode** |

## Dark endpoint

| Scope | Means |
|---|---|
| Shipping | An endpoint a normal client cannot call. A direct API call proves it, then it moves |
| Casual | A public route that merely lacks a doc. That is not this |

## Boundary

| Scope | Means |
| --- | --- |
| Seam | The public surface a test calls without reaching inside |
| Value | An input at the edge of a decision: empty or zero, one, at the limit, one past, one invalid |

Seam: [codebase-design](../engineering/codebase-design/SKILL.md), [tdd](../engineering/tdd/SKILL.md). Value: [tests](../shared/tests.md).

Misleading names: a boundary test that calls a private collaborator is on the wrong seam. A seam test that sweeps input edges belongs with unit tests.

## Dangling reference

| Scope | Means |
|---|---|
| This pack | A pointer whose target is missing (import, path, URL, config key, env, doc or agent-file link). Opposite of an orphaned target |
| Casual | Any stale comment |

Misleading names: **orphan** for a broken pointer. An orphan is a target nothing points at.

## Dead code

| Scope | Means |
|---|---|
| This pack | Unreachable statements, unused symbols, test-only production code, and unused dependencies. Floor: zero, with dangling references ([dead-code](../shared/dead-code.md)) |
| Casual | Only commented-out blocks |

Misleading names: a production function only tests call is dead code from production, not a "test seam".

## Estimate

| Scope | Means |
|---|---|
| This pack, `estimate-calibrate` | Hour band (low / mid / high) from core overlap and anchors, before a quote |
| This pack, `outcome-estimate` | Aggregated `fixed_bill_usd` with status `estimated`, from gap grades plus that hour band |
| This pack, `write-plan` Est. size | Changed lines and files for a slice budget. Not a fee |

Misleading names: **estimate** for a contract price inside `write-plan` or `implement`. That price is assembled only in outcome-billing, before `request`.

## Explainer

| Scope | Means |
|---|---|
| This pack, `explain-code` | Animated HTML of a bug or code path |
| This pack, `explain-steps` | Illustrated step PDF for a non-technical person |

Misleading names: **explainer** for a talk deck ([presentation](../writing/presentation/SKILL.md)) or for `explain-code` when the ask is a how-to PDF.

## Fingerprint

| Scope | Means |
|---|---|
| Intake / signal | sha256 of `source` + `source_id` + space-normalized title (`signalFingerprint` in `shared/fingerprint.mjs`) |
| Learn / retro | stopword-normalized excerpt; readable or sha256 prefix (`contentFingerprint`) |

`normalizeText` modes (dedupe keys, not fingerprints): `SPACE` keeps punctuation; `ALNUM` keeps ascii `[a-z0-9]`; `WORDS` keeps Unicode letters, digits, `_`. Callers: morning-brief and repo-issues titles (`ALNUM`); process-recording tasks (`WORDS`). Misleading names: calling those normalize keys a fingerprint.

## Intern train

| Scope | Means |
|---|---|
| This pack | Four-step method to train the AI like an intern ([intern-train](../engineering/intern-train/SKILL.md)) |
| Casual | Teaching the human. That is [teaching-mode](../shared/conversation/teaching-mode.md) |

Misleading names: **teaching-mode** for intern steps, or intern-train when the user asked to be walked through.

## Opportunity

| Scope | Means |
|---|---|
| Learn (`repo/learn`) | One JSON record wrapping a harvest hit plus source fields (correction, frustration, disagreement, rework, and related kinds) |
| Discover (`development/plan/discover`) | A customer need on the opportunity solution tree |

Misleading names: **opportunity** for a discover-tree node when the payload is a learn record, or the reverse.

## Review

| Scope | Means |
|---|---|
| This pack, `review` | Read-only multi-stage check of a code change |
| This pack, `contract-review` | Read-only 10-lens check of a fixed-fee engineering contract packet |

Misleading names: **review** for a contract packet, or **contract-review** for a code diff.

## Recreate

| Scope | Means |
|---|---|
| Intake | Gate on a bug writeup: `possible` when a command, click, or query showed the actual outcome and Evidence records it; else `needs-context` |
| Casual | The steps themselves. Use **Steps to reproduce** |

Misleading names: **repro** as the gate (that is Recreate) or as the writeup (that is the seven sections plus Evidence).

## Tier

| Scope | Means |
|---|---|
| Risk | Shape/path class `low` / `medium` / `high` from [classify-tier](../repo/ai-risk/scripts/classify-tier.sh) |
| Pipeline depth | `fast` / `low` / `medium` / `high` from [tier-depth](../shared/tier-depth.md) (`fast` = fast-track eligible) |
| Model pick | `smart` / `standard` / `fast` from [pick-model](../shared/pick-model.md) |
| Intake admit | push → pull → parse → AI fallback |
| Contract | hard / soft requirement |

Misleading names: **fast** for model pick when the depth is meant, or the reverse.

## Test-only production code

Pack meaning and fix: [dead-code](../shared/dead-code.md) (Test-only production). Casual: a test double.

Misleading names: **test seam** for a production export only tests call.

## Zombie dependency

| Scope | Means |
|---|---|
| This pack | A package in a manifest that nothing imports. Find with deptry (Python; pipdeptree only prints the tree), depcheck or knip (JS/TS), cargo-udeps or cargo-machete (Rust), `go mod tidy` then diff (Go) |
| Casual | A locked transitive package |
