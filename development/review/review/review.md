---
name: review
description: Read-only multi-stage review of an implement branch or PR/MR against its plan. Runs only the review-* stage skills the diff needs (plan, logic, non-happy-logic, tests, security, data, ui, dependencies, infra, concurrency, code-quality), then the regression gate. This skill does not run /verify or review-proof. Use for "review this", /review, or when a chain names review.
argument-hint: "[PR/MR number | branch] [plan path]"
---

# Review

Read-only. Never edit code; findings go back to the implementer. Host CLI: `gh` or `glab`, whichever the repo uses. This skill does not run [`/verify`](../../build/verify-change/verify-change.md) or `review-proof`. `/verify` is its own skill. Before asking the human, filter answered items per [bias-to-action](../../../shared/bias-to-action.md#ask-only-on-a-real-blocker).

Runs alone on a branch or a plan. A chain may omit implement. This skill does not verify or watch. Review depth: [tier-depth](../../../shared/tier-depth.md) (`fast` skips multi-critic).

## 1. Pick stages

- `development/review/review/scripts/stages.sh <base>` → `{stages:[{id, skill, active, reason, files[]}]}`. Thresholds: `stages.sh -h`
- `repo/activate-ai.mjs <base>` → AI files for this diff (rules, checks, the owning skill, tests). Load those. Review stages stay with `stages.sh`
- `plan`: always run
- Other stages: run only when `reason` shows a diff signal
- Name active stages in one line: `stages: plan, logic, security`. Skipped stages need no mention
- Enable a skipped stage only when the diff plainly needs it; say why

| Skill | Looks at | Active when |
|---|---|---|
| [review-plan](../review-plan/review-plan.md) | scope vs plan, unplanned files, repo rules | always |
| [review-logic](../review-logic/review-logic.md) | main-path logic vs acceptance criteria | 5+ added non-test code lines |
| [review-non-happy-logic](../review-non-happy-logic/review-non-happy-logic.md) | errors, boundaries, nulls, timeouts, external-call failure | logic on, and added lines handle those |
| [review-tests](../review-tests/review-tests.md) | coverage and quality of tests | code or tests changed |
| [review-security](../review-security/review-security.md) | authn/authz, injection, secrets, crypto | security paths or risky tokens |
| [review-data](../review-data/review-data.md) | schema, migrations, queries | schema, model, migration, SQL |
| [review-ui](../review-ui/review-ui.md) | design fidelity, accessibility, states, era and slop critics | UI files |
| [review-dependencies](../review-dependencies/review-dependencies.md) | added or bumped packages | manifest or lockfile |
| [review-infra](../review-infra/review-infra.md) | CI, containers, IaC, env, flags | config or deploy paths |
| [review-concurrency](../review-concurrency/review-concurrency.md) | races, retries, caches, unbounded work | locks, async, cache, retry, queries |
| [review-code-quality](../review-code-quality/review-code-quality.md) | clean-code floor, docs rule, via scripts | code or docs changed |

- Findings: severity (bug · suggestion · nit), stage id, `file:line`, description, fix
- Prefer a project review skill for a stage when one exists
- Diff over ~400 lines with 3+ active stages → one read-only subagent per stage skill; merge results here. Smaller diffs: inline

## 2. Run

Run each active stage skill in table order. The request `## Testing Strategy` is the test bar: `review-tests` checks the diff against it, and a UI block on the request makes `review-ui` check screens, states, flows, visual / UI-grader, accessibility, and responsive and dark mode. Any `bug` from any stage → verdict `fix required`. Criteria list: `development/review/review/scripts/review_check-criteria.sh <plan> <findings>` ([criteria-list](../../../shared/criteria-list.md)). Exit 1 → each missing or unmet Id, or missing evidence, is a bug; add those to blocking `k` for `verdict.sh`. Numbered sidecar: `development/build/verify-change/scripts/verify-change_check-requirements.sh <plan>` ([strict-requirements](../../../shared/strict-requirements.md)); exit 1 → bug per violation. Do not run [`review-proof`](../review-proof/review-proof.md) or `/verify`; those belong to the verify station.

## 3. Verdict

| Verdict | Next |
|---|---|
| approve | Regression gate (§4) |
| fix required, rounds left | Write `/tmp/pir-<topic>/review-roundN.md`; orchestrator resumes the same implementer agent |
| fix required, rounds spent | Stop; hand findings + implementer id to user; skip §4 |

## 4. Regression gate (after approve; required)

Before the gate: `development/shared/forge/scripts/integrate-plan.sh origin/<base>`; behind base → report `integrate: needed (<strategy>)`. Gate still runs on the tip as is. Stacked branch: merge the parent into the child. Stack: `integrate-plan.sh` reads it from the forge via `stack-discover.sh` (pass `--stack b1,b2,...` only to override); plans only the bottom N (default 3); the rest come back as `deferred`, left alone (deep stacks burn tokens; the parent merges up when the lower MRs land). Strategy order: `--strategy`, then `PIR_INTEGRATE`, then repo `.ai/integrate`, then the user integrate file, default merge (`integrate-plan.sh --help`).

1. Command: repo's documented system-regression / end gate. None → `regression: skipped (no script)`; run lint + typecheck + unit tests on branch tip instead
2. Run on branch tip, clean tree. Fail → `regression: failed`; treat as `fix required` with log tail
3. Never call a run merge-ready without a pass or explicit user skip
4. Failures identical on base branch = pre-existing: report, don't block

## Output

Verdict · stages run · findings table (stage column) · criteria rows (Id, Result, Evidence) · regression status. ≤15 lines unless findings need more.
