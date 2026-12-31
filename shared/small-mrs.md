# Small MRs

One reviewable context per MR; a low-risk MR may bundle several small logical changes ([fewest MRs](#how-to-keep-it-small)). Small changes get faster, more careful reviews, merge with fewer conflicts, and revert cheaply. Industry guidance: ~100-200 changed lines is easy to review well; quality drops past ~400; ~1000 is too large to review.

## Budgets (changed lines, excluding lockfiles, generated code, snapshots)

Three checks on the same MR. Each total is its own files only. A large doc diff does not spend the app budget, and app code does not spend the doc budget. Any one check over its hard limit blocks the MR.

| Check | Files | Warn | Block |
|---|---|---|---|
| App | Product source and everything else counted | > 600 | > 1200 |
| Support | Shell scripts anywhere; `scripts/` anywhere; repo-root `tools/`, `bin/`, `hooks/`, `skills/`, `rules/`, `ci/`; CI (`.github/`, `.gitlab/`; extra dirs in `.ai/stack-paths.json` `supportPathGlobs`); AI setup (`.ai/`, `.claude/`, `.cursor/`, `.cursorrules`); git hooks (`.githooks/`, `.husky/`); lint and format config; Makefile and Dockerfile | > 1200 | > 2400 |
| Docs | `*.md`, `*.mdx`, `*.rst`, `*.adoc`, `*.asciidoc`, and anything under `docs/`, `doc/`, or `documentation/` | > 3000 | > 6000 |

App bands: ≤ 200 ideal, 201-600 fine, 601-1200 warn, > 1200 block. Support is that scale doubled. Docs are the wide band: prose reviews differently from code, and a doc MR can be long without hiding a behavior change.

A file matches the first row that fits: docs, then support, then app. A rename counts as the destination. Tests that sit with the app count as app.

Omitted from every budget: lockfiles (`package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lock`, `bun.lockb`, `go.sum`, `composer.lock`, `Gemfile.lock`, `Cargo.lock`, `poetry.lock`, `Pipfile.lock`, `flake.lock`, `*.lock`, `*lock.json`, `*lock.yaml`), snapshots (`*.snap`), minified (`*.min.js`, `*.min.css`), and generated paths (`generated/`, `__generated__/`, `*.generated.*`).

Env, per check: `MR_SIZE_SOFT` / `MR_SIZE_HARD` (app), `MR_SIZE_SUPPORT_SOFT` / `MR_SIZE_SUPPORT_HARD`, `MR_SIZE_DOCS_SOFT` / `MR_SIZE_DOCS_HARD`.

Write inside these budgets while editing. In `standard` mode, pre-push and MR creation fail when any check is over its hard cap. `documentation` and `risk-based` leave that hard block off ([Slicing config](#slicing-config)).

## Low-risk repos

- Qualifies: ships nothing that runs for users (no deployed app, service, job, or data). E.g. docs, AI config/skills/rules, personal tooling
- Never qualifies: deployed code, shared libraries, infra
- Declare: tracked `.mr-size` at repo root, line `risk: low` or `risk: none`
- Effect: any check over its hard limit → advisory line `low-risk repo (.mr-size): size is advisory`, exit 0
- `none`: everything `low` does, plus push after every green commit and `check-privacy.sh` strict (no patterns file blocks). For repos where the privacy check is the only gate
- Split advice unchanged. One concern per commit still applies
- `risk: low` and `risk: none` apply in `standard` mode. `documentation` and `risk-based` turn the hard block off on their own

## Slicing config

Tracked `.mr-size` at the repo root. One `key: value` per line. Blank lines and `#` comments are ignored. The branch-size gate reads this file (`check-mr-size.sh`, `pre-push-gate.sh`).

| Key | Values | Absent |
|---|---|---|
| `repo_type` | `standard`, `documentation`, `risk-based` | `standard` |
| `risk_tolerance` | `low`, `medium`, `high` | `low` |
| `risk` | `low`, `none` | hard block stays on in `standard` |

Aliases: `repoType` and `slicing_strategy` (or `slicingStrategy`) are `repo_type`. `riskTolerance` is `risk_tolerance`. Unknown `repo_type` is `standard` and the check says so. Unknown `risk_tolerance` is `low` and the check says so.

| `repo_type` | Hard block | How to slice |
|---|---|---|
| `standard` | On, at the budgets above. `MR_SIZE_*` still overrides the numbers. `risk: low` or `none` makes the block advisory | Fixed-size PRs inside the budgets |
| `documentation` | Off. Any size is allowed | A documentation repo. Line count does not block the push |
| `risk-based` | Off. Line count does not override risk-group slicing | Bundle low-risk changes together. Bundle medium-risk changes in their own group. Bundle high-risk changes in their own group. Maximize change per group. Minimize PR count |

`risk_tolerance` is the highest tier a group may merge unattended. It does not mix the three groups. The merge predicate is the [change-risk gate](../repo/ai-risk/rules/merge-policy.md#change-risk-gate).

| `risk_tolerance` | Unattended ceiling |
|---|---|
| `low` | Low-risk groups |
| `medium` | Low and medium groups |
| `high` | Low, medium, and high groups |

An unclear tier needs a review. A consumer that slices by risk puts this in `.mr-size`:

```
repo_type: risk-based
risk_tolerance: low
```

## How to keep it small

- Medium and high risk: refactor, behavior change, dependency bump, generated output, and docs are separate MRs. Low risk: they may bundle under the fewest-MRs bullet below
- Mechanical changes (renames, formatting, moves, regenerated clients) go alone so reviewers can skim
- Fewest MRs: when risk is low, the total easily fits (well under the Warn line, in the ideal or fine app band) and one reviewer holds the context (same helper, files, or flow), bundle several logical changes into one MR. One commit per logical change keeps them separable. Split when risk is medium or high, the total nears Warn, or the contexts differ. A stack is the exception, never a convenience; a pending parent MR touching the same lines means fold the child into it
- Ship preparatory refactor first, then the feature that gets small because of it
- Slice vertically (thin end-to-end path) or along natural seams: schema vs code using it, backend vs frontend, library vs call sites
- Cut slices in the plan first, by concept, with rough sizes ([write-plan §1c](../development/plan/write-plan/write-plan.md#1c-slices)); implement runs them in order
- Stack dependent MRs; each branches from the head of the MR below and targets that branch, never the default branch; merges flow upward (merge, don't rebase shared branches). Cloud agents: `starting_ref` = that branch. Scope and order: [Stacks](#stacks-one-ticket-safest-first)
- Hide unfinished work behind a flag instead of a long-lived branch. The flag and the replaced path come out with the contract MR ([delete-replaced](delete-replaced.md))
- A UI feature prefers a hidden page or developer menu ([dark-page](dark-page.md)). An endpoint prefers to stay dark until a direct call proves it ([dark-endpoint](dark-endpoint.md))
- Open a draft early. Large unfinished branch = signal to cut the next slice now
- Measure before building: run the size check, add only what fits under the hard limit; extra scope goes to the next slice. A built-then-reset change costs the full build and test run
- Tests and the code they cover ship together, same MR, even if it grows slightly
- One logical change per commit, message says why. Reviewers go commit by commit. Moves and renames get own commit
- Review own diff before asking. Comment inline on any hunk whose reason isn't obvious

## Stacks: one ticket, safest first

A stack merges bottom to top. Integrate (merge the parent into the child) only the bottom 3 per pass, configurable; defer the rest: deep stacks burn tokens, and the parent merges up when the lower MRs land. `integrate-plan.sh` plans it; the forge base branch is the source of truth (`stack-discover.sh`). The MR description may name a parent MR as context only; never list the stack.

**Scope: one ticket per stack**

- A stack is the MRs of a single ticket; every MR in it carries that ticket. Never mix tickets in one stack
- Dependent ticket: own stack, branched from the head of the parent ticket's top MR; first MR targets that branch so the diff is the dependent ticket only. Merge the dependent stack only when the parent stack is fully merged; retarget the bottom MR to the default branch
- Independent tickets → separate MRs targeting the default branch
- Why: mixing tickets in one stack ties one ticket's release, revert, and review to another's; a stalled lower MR blocks unrelated work. Dependent tickets use the rule above

**Order: safest first, riskiest last**

Put the most failure-prone work at the end. If something fails in review, CI, or production, everything below has already landed and proven itself; only the last piece is blocked or reverted.

| Position | What goes there | Typical examples |
|---|---|---|
| Bottom (merge first) | Reversible, mechanical, behavior-neutral | Tests, docs, renames, formatting, pure refactors, unused code, dependency bumps with no API change |
| Middle | Behavior added but inert or guarded | Code behind off flag, additive schema changes, endpoints with no callers |
| Top (merge last) | Hard to undo or user-visible | Flag flips, cutovers, behavior changes, auth, payments or data handling, destructive migrations, deleting the replaced path, infra and deploy config |

- **Expand, migrate, contract:** add the replacement path first, move callers next ([delete-replaced](delete-replaced.md#migrate-or-move)), remove the replaced path last. Destructive step is always the final MR. Contract is required; never skip it to keep the replaced path "just in case". Same-change delete when no stack is needed ([delete-replaced](delete-replaced.md))
- **Activation is its own MR:** keep the switch (flag default, route, config) separate from code it turns on. Riskiest moment = one small, revertable diff
- **Dependencies fight the order:** if lower MRs need a risky change, cut it as thin as possible, land behind interface or flag, keep rest above or beside it. Don't let a large risky MR sit at bottom
- **Label each MR** in stack table with risk (low / medium / high) and how to revert
- **Don't mix tiers:** refactor riding in a high-risk MR hides in the risk. Move it down the stack
- **Revert plan:** reverting top MR must leave lower ones working. Check before merging top

## Before opening an MR

1. Run `scripts/clean-code/check-mr-size-app.sh`, `check-mr-size-support.sh`, and `check-mr-size-docs.sh` (or `check-mr-size.sh`, which runs all three)
2. Over budget: list concerns in diff, cut along those lines, open first slice
3. Description states what changed, scope or risk, and anything reviewer must run or check

## Overriding

`CLEAN_CODE_SKIP=1` for one command; state why in MR description. For cases like a single large rename, vendored drop, or unsplittable migration. Never for convenience.
