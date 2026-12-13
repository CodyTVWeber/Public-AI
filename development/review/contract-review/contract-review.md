---
name: contract-review
description: Review a fixed-fee engineering contract packet through 10 lenses. Use for a statement of work, exhibit set, or "contract review". Report-only. Not a code review-* stage.
argument-hint: "[packet dir]"
min-tier: standard
---

# contract-review

Read-only. Never edit the packet. JSON, then `VERDICT: PASS|FAIL`. Research: [2026-12-11 lenses](../../../docs/2026-12-11-fixed-fee-contract-review-lenses.md).

## 1. Ledger

`scripts/contract-review_doc-ledger.sh DIR` → docs, missing, extra, unattached, terms.
`scripts/contract-review_xref-check.sh DIR` → dangling refs.
Either fail → `VERDICT: FAIL`.

## 2. Lenses

Checks: `references/contract-review_lens-checks.json`. Mechanical: `scripts/contract-review_run-lens.sh LENS DIR` (`--all` for every lens). One worker per lens; worker uses that lens's `ask` on gaps the script cannot see. Findings: bug · suggestion · nit, lens id, `file:line`, description, fix.

| Id | Lens |
|---|---|
| 1 | Scope/Deliverables |
| 2 | Pricing/Double-Charge |
| 3 | Exhibit/Precedence |
| 4 | Cover-Note Consistency |
| 5 | Milestones/Schedule |
| 6 | Acceptance Criteria |
| 7 | IP/Confidentiality/Security |
| 8 | AI-Tool Disclosure/Data Governance |
| 9 | Liability/Warranty/Indemnity |
| 10 | Termination/Final-Fee |

## 3. Rounds

Each round runs all 10. `scripts/contract-review_early-exit.sh PASSES.json` stops after two consecutive clean rounds. Cap: 5 ([loop-limits](../../../shared/loop-limits.md)).

## 4. Verdict

FAIL: ledger gap, dangling xref, or any lens `bug`. Else PASS. Report-only.

## 5. Standing obligations

Engagement rules (AI disclosure, confidential material, client-owned repo, US-based team when required, warranty alignment): [contract-client](contract-client.md). Lenses 7–9 still check the packet text.

## 5. Standing obligations

Engagement rules (AI disclosure, confidential material, client-owned repo, US-based team when required, warranty alignment): [contract-client](contract-client.md). Lenses 7–9 still check the packet text.

## Not here

Code diff → [review](../review/review.md).
