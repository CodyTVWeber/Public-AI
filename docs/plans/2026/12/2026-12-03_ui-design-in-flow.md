# UI design in the flow

Date: 2026-12-03
**Branch:** `feat/ui-design-in-flow`
**Status:** in progress

## Context

UI skills sit in `skills/experimental/` and only build screens. Design work (pick a design system, build one, prototype, Figma fidelity) has no home; `align` and `write-plan` ask for Figma links inline. User direction: design belongs upstream (discover, align) and inside development (plan, implement, review) as a fallback.

| Piece | Path | Role |
|---|---|---|
| `ui`, `ui-craft`, `ui-interaction` | `skills/experimental/{ui,ui-craft,ui-interaction}/` | Build bars; leave experimental |
| `figma-fidelity` | `skills/development/plan/align/references/figma-fidelity.md` | Authority levels; 5 load sites (align, write-plan, implement, review-ui, ui) |
| `design-system-rule` | `skills/experimental/ui/references/design-system-rule.md` | Template for a path-scoped design-system rule |
| `ui-lists`, `check-ui-lists.mjs` | `skills/experimental/ui/{references,scripts}/` | `.ai/ui/` precedence lists; setup-repo scaffolds them |
| `discover`, `align` | `skills/development/plan/` | Upstream; `align` at budget (60 lines): hooks only |
| `write-plan`, `implement`, `review-ui` | `skills/development/{plan,build,review}/` | Kanban stations that consume the design |

Read from: `origin/main` `6756f18`.

## Decisions

### D1. Layout

| Old | New | Why |
|---|---|---|
| — | `skills/development/plan/ui-design/` (skill `ui-design`) | Design is an upstream activity; `plan` holds the upstream skills |
| `skills/experimental/ui/` | `skills/development/shared/ui/` | Loaded by `ui-design` (code prototypes), `implement`, `write-plan`: 3 phases → `shared/` |
| `skills/experimental/ui-craft/` | `skills/development/shared/ui-craft/` | Loaded by `ui`, `ui-design`, `review-ui` |
| `skills/experimental/ui-interaction/` | `skills/development/shared/ui-interaction/` | Same |
| `plan/align/references/figma-fidelity.md` | `shared/ui/references/figma-fidelity.md` | 5 load sites across plan, build, review; couples with the `fidelity` enum in `ui-lists` |
| `experimental/ui/references/design-system-rule.md` | `plan/ui-design/references/design-system-rule.md` | Only `ui-design` writes the rule; `ui` hands off to it |

### D2. Name `ui-design`, not `design`

Manifest class `design` and skill `codebase-design` already mean code structure. A skill `design` would collide in the catalog and in `start-here` routing. `ui-design` joins the `ui-*` family.

### D3. Class `support`

`implement` (core) and `review-ui` (support) load the bars; `align` (core) loads `ui-design`. Class `support` installs them with `--skills core`, so links resolve in synced repos.

### D4. Hooks

| Station | Hook |
|---|---|
| `discover` | Usability test on a UI bet → `ui-design` prototype |
| `align` | `ui` true → `ui-design`; output fills spec Design sources (one line, replaces the figma-fidelity call) |
| `write-plan` | Plan carries a **Design** section (design system, Design source of truth, prototypes). Absent → `ui-design quick` or a Risk row |
| `implement` | Screens load `ui` (interaction, craft, cheat sheet). Plan lacks Design → `ui-design quick` first, written back into the plan |
| `review-ui` | Checks against `ui-interaction`, `ui-craft`, and the design-system rule; UI diff with no Design section = finding |

`ui-design quick` = inventory, pick, fidelity. No prototype, no build.

## Why this approach

- One owner for design decisions; stations link it instead of each asking for Figma links
- Bars in `shared/` per the lift rule; the kit can extract to its own top folder once it has a shape
- `quick` keeps the fallback cheap: a design system pick plus a reference beats coding with none

## Concrete steps

| # | Commit | Owned paths | Done when |
|---|---|---|---|
| 1 | Plan | this file | Committed |
| 2 | Move (own commit) | D1 moves via `git mv`; every link and path to them: `AGENTS.md`, `skills/CATALOG.md`, manifest, `skills/README.md`-level group READMEs, `skills/repo/setup-repo/{README.md,scripts/tests/bootstrap.test.sh}`, `skills/writing/presentation/references/theme.md`, `check-ui-lists.mjs` schema path, `ui-lists.md` | `check-links.sh`, `check-skill-catalog.sh`, `run-all.sh` exit 0; no `experimental/ui` match |
| 3 | `ui-design` skill | `skills/development/plan/ui-design/` (`ui-design.md`, `SKILL.md`, `README.md`, `references/{pick-design-system,prototypes}.md`), catalog, manifest, `plan/README.md` | Body ≤ ~60 lines; catalog check green |
| 4 | Hooks | `discover.md`, `align.md`, `align/assets/templates/spec.md`, `write-plan.md`, `write-plan/README.md`, `implement.md`, `review-ui.md`, `shared/ui/ui.md`, `rules/skills-tree.md` + setup-repo copy | `align.md` ≤ 60 lines; `check-copies.sh` green |

## Risks

- Synced repos and personal skill links pointing at `skills/experimental/ui*` break until re-linked
- `support` grows by 4; default installs carry the UI bars in non-UI repos

## Verification

Acceptance criteria:

- AC-1: Every `SKILL.md` name sits in one manifest class and one catalog row; `ui-design`, `ui`, `ui-craft`, `ui-interaction` are `support`
- AC-2: No tracked file references `experimental/ui`, and every relative link under `skills/` and `rules/` resolves
- AC-3: A core install links `ui-design`, `ui`, `ui-craft`, and `ui-interaction`
- AC-4: Scaffolded `.ai/ui` lists pass the checker at its shared path
- AC-5: `discover`, `align`, `write-plan`, `implement`, and `review-ui` each link `ui-design` or the shared bars

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `scripts/lint/check-skill-catalog.sh` exits 0 | script |
| system | critical | AC-2 | `git grep -n 'experimental/ui'` prints nothing; `scripts/lint/check-links.sh` exits 0 | script |
| api | happy | AC-3 | `bootstrap.sh <tmp repo> --skills core --skills-from .` plan's skills step names the four skills | script |
| api | critical | AC-4 | `skills/repo/setup-repo/scripts/tests/bootstrap.test.sh` passes "scaffolded ui lists are valid" | script |
| system | happy | AC-5 | `git grep -l 'ui-design'` lists the five station files | script |

## Monitoring plan

No runtime change: monitoring skipped.

## Out of scope

- Extracting a top-level design-system kit folder
- New checker scripts for the Design section
- Editing personal skill links outside the repo
