---
name: contract-verify
description: Contract review + verify stage. Proof pass: every requirement linked with commentary or waived, zero orphans in both directions, coverage report, exit code gate.
disable-model-invocation: true
---

# contract-verify
Public-AI stages: review (proof pass over every link) + verify (script gate). Script: `scripts/verify.mjs`.

## Run
`node scripts/verify.mjs OUT/requirements.json OUT/xref.json --addresses addresses.json --out OUT/`
Outputs `coverage-report.json`, `coverage-report.md`. Exit 0 pass, 1 fail.

## Checks (script-decided)
- unlinked: requirement with no non-empty-commentary link and no waiver rationale.
- empty_commentary · dangling_rfp_id (entry for unknown requirement) · dangling_address (needs `addresses.json`) · stale (rfp_hash drift) · structural.
- These apply to hard-tier requirements only.

## Soft tier (non-blocking)
- Each soft (`may`) requirement: `score` 0..10; 0 when unlinked or unscored.
- `soft`: `numerator = sum(scores)`, `denominator = 10 × soft_count`, `ratio`, `percentage`, `display` (`42/80 (52.5%)`), scored > 0 vs 0, per-item scores.
- Soft never exits 1, even when all score 0. Exceptions: invalid score or dangling `rfp_id` (structural).
- `warnings[]` + md WARNING when `soft_count > 0` and all soft scores are 0: high risk the client dislikes the overall submission.

## addresses.json
`{"docs": {"<DOC>": {"addresses": ["<addr>", ...]}}}` — generated from the built contracts' clause list, not hand-typed.

## Reference gate (mandatory)
`node scripts/verify.mjs --refs DOCS_DIR [RFP.txt ...]` (add `--all` for OK rows, `--summary` for counts on stderr).
- Scans inline reference IDs (label IDs, chunk/step IDs, `Section N`/`§N`/`RFP Section N`, exhibit/schedule items) against definitions in the docs.
- Definition References = ONE-TO-MANY (1:N): 1 canonical definition, many references. Requirements References (report `relations.requirements`) = MANY-TO-MANY (M:N).
- Output rows: `reference ID | used-in | defined-in | OK|DANGLING|DUPLICATE`. DANGLING = used but never defined, or defined label ID never used. DUPLICATE = >1 canonical definition (heading address or list definition).
- Default prints only non-OK rows; silent + exit 0 when clean; exit 1 on DANGLING or DUPLICATE.
- Pass a cited source document (for example the RFP text) alongside the docs so its section references resolve.
- Rules: `rules/contract-pipeline.md` Gates.

## Reviewer duty (not script-decidable)
Read each commentary: does the address actually fulfill the requirement? List requirement IDs reviewed with the evidence cited. Large lists run 5 review rounds.

## Done when
Exit 0 and reviewer verdict per requirement recorded.
