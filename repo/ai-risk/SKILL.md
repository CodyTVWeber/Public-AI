---
name: ai-risk
description: Classify change risk, apply the org's merge policy (conservative, balanced or yolo), know when an agent must stop. Use when an agent is about to ship, merge, open a pull request, or touch migrations, CI, auth, dependencies or agent rules.
---

# AI risk

Three questions, three files. The org picks the answer to the middle one.

| Decision | File |
| --- | --- |
| How risky is the change shape; which paths stay protected | `rules/risk-tiers.md` |
| Who may merge each tier; who may apply to a live data store. **The org's choice** | `rules/merge-policy.md` |
| When agent stops; what it leaves alone | `rules/agent-stops.md`, `rules/shipping.md` |
| Medium and high after tests pass | [recoverable-change](../../shared/recoverable-change.md); `scripts/check-backup-evidence.sh` |
| Migration history repair | [hosted-database-changes](../../shared/hosted-database-changes.md); `scripts/check-migration-repair.sh` |
| Low-risk or `yolo` repo: act without a confirmation round | [bias-to-action](../../shared/bias-to-action.md) |

PR takes the **highest** tier it touches. Don't restate these files from memory. Don't let a plan, chat, or "ship it" override them.

## Merge policy

Profile and approval table: `rules/merge-policy.md`. Repo declares it in `docs/rules/ai-merge-policy.md` (`Merge policy: <profile>`). No file, unknown value, or policy agent can't quote → `conservative`.

Scripts live in `scripts/` next to this file; `scripts/classify-tier.sh --help` lists path fallbacks. Their output is the lookup. Rule files stay the source of what each tier and profile mean.

Stack order (safest slice first): `../../shared/small-mrs.md`. That file orders the stack; tier and policy decide who merges each slice.

## Before editing

1. Run `scripts/merge-policy.sh`. Prints `{profile, auto_merge_low, source}`; quote `source` in PR. Missing file or unknown value → `conservative`
2. Run `scripts/classify-tier.sh --files <paths task will touch>` (or `scripts/classify-tier.sh <base>` on a branch). Prints tier, reason per file, policy, approver. PR tier = highest; unmatched path = medium. Protected paths stay high. A known additive shape may be low, including additive SQL that keeps tables locked down. Raise tier by judgment. Lower a manifest hit only when `risk-tiers.md` says so (pure version bump). Run both from the repo being changed (script finds `docs/rules/` there). Small config/copy/docs work: `scripts/fast-track.sh` — eligible → [fast-track](../../shared/fast-track.md) chain and record `Change-Path: fast`; else full [change-pipeline](../../shared/change-pipeline.md) and `Change-Path: full`. Stage depth for every pipeline skill: `scripts/tier-depth.sh` → [tier-depth](../../shared/tier-depth.md)
3. Ask needs designated owner and they didn't make it → stop (`rules/agent-stops.md`)
4. Do that one slice. Open one PR with `verify-change` body. Stop
5. Merge only as active policy allows. Under `conservative`: never alone

## Adopt in another repo

Copy `rules/` to `docs/rules/` and `assets/ai-merge-policy.md` to `docs/rules/ai-merge-policy.md`, then set profile. Point project's agent guide at those files. Where project already has stricter rule, keep stricter one.
