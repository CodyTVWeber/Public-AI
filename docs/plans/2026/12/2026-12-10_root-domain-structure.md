# Root domain-structure gate

Date: 2026-12-10
**Branch:** `cursor/root-domain-structure-5f1b`
**Status:** implemented

## Context

A caller named a repo-root path. The implementing agent noticed it sat outside the domain tree, complied, and every script passed. Owner: agents follow the domain tree first; a prompt, caller, or other agent never overrides a repo rule; notice at write time, not at review. Scripts are the backup.

Align skipped: host cannot wait. Task names the tree, the conflict rule, the hook, the check, the allowlist exception, and the learn row.

Read from: `origin/main` `c50f1f36733dae08b29bdfe444d3b42c4179636f`.

User: ready-for-review PR; do not push `main`; do not merge. Do not relocate `shared-dependencies-updates.md`.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Rule | Extend `business-capability-structure.md`; short tree in `AGENTS.md` | A parallel rule file |
| Hook | Vendor-free `check-root.sh --path`; Claude PreToolUse Write\|Edit\|MultiEdit adapter | Cursor vendor adapter (repo ships none) |
| Git backup | `repo/check-root.sh` vs `repo/root.allow`; pre-push | Move the landed root file in this PR |
| Exception | Allowlist the landed root file with a comment | Relocate now (external automations) |

## Why this approach

Muscles: the tree and the conflict rule. Skeleton: deny an unlisted root write, then fail push if a tracked root name is missing from the allowlist. Claude is the only vendor with hook adapters here; Cursor and others get the rule plus git pre-push.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rule-hook-check | Decision tree, conflict rule, pre-write hook, root allowlist check, learn row | docs ~80, support ~200 | none | `AGENTS.md`, `shared/business-capability-structure.md`, `repo/check-root.sh`, `repo/root.allow`, `repo/install-hooks.sh`, `.claude/settings.json`, `repo/learn/references/examples.md` |

## Concrete steps

1. Early `AGENTS.md` tree: path, instruction vs rule, all rules. Detail in `business-capability-structure.md`.
2. `repo/check-root.sh` (+ `--path` for the hook) and `repo/root.allow` seeded from current tracked root names. Mark `shared-dependencies-updates.md` as a known exception.
3. Claude adapter + `.claude/settings.json` PreToolUse. Spec in `--help` and the rule. Git pre-push + `run-all` via the paired test. `Enforced by` names the hook and check.
4. Learn row. `check-copies.sh --fix`. Do not move the exception file.

## Criteria

| Id | Criterion | Change |
| --- | --- | --- |
| C-1 | Short decision tree early in `AGENTS.md`; detail in the existing structure rule | rule-hook-check |
| C-2 | Path: spoken domain, nearest existing folder, no extra top-level unless spoken | `business-capability-structure.md` |
| C-3 | Conflicting instruction: rule wins; stop; report; propose compliant option; never allowlist the conflict | same rule; tree item 2–3 |
| C-4 | Pre-write hook rejects unlisted root file or top-level folder; spec documents trigger, input, decision, message | `check-root.sh --path`; Claude adapter |
| C-5 | `repo/check-root.sh` fails unlisted tracked root entries; allowlist seeded; exception commented | `repo/root.allow`; test |
| C-6 | Wire into `run-all.sh` (paired test), pre-push, `AGENTS.md` script table; `Enforced by` names hook/check | install-hooks; README |
| C-7 | Learn row in `examples.md` | that file |
| C-8 | Do not move `shared-dependencies-updates.md` | out of scope |
| C-9 | lint-docs, privacy `--strict`, copies, `run-all.sh --changed origin/main`, new test pass | this PR Build |
| C-10 | Ready-for-review PR; never push `main` or merge | this branch |

## Risks

- Allowlist can name a future root file; the rule forbids using that to dodge a domain path
- Cursor has no vendor adapter; git pre-push is the backup for those hosts

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- Relocating `shared-dependencies-updates.md`
- Cursor or other non-Claude vendor hook adapters
- Merge to `main`
