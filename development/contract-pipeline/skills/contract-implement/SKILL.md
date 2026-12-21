---
name: contract-implement
description: Contract implement stage. Per-requirement pass/fail acceptance criteria plus many-to-many (M:N) Requirements References links (requirement to contract addresses with commentary); renders clickable Markdown/HTML views.
disable-model-invocation: true
---

# contract-implement
Public-AI stage: implement (TDD-style: criterion first, then the link). Script: `scripts/implement.mjs`.

## Run
- `implement.mjs scaffold OUT/requirements.json --out OUT/` → `xref.json` (acceptance prefilled; merges existing).
- `implement.mjs validate OUT/requirements.json OUT/xref.json` (structure only).
- `implement.mjs render OUT/requirements.json OUT/xref.json --out OUT/` → `xref.md`, `xref.html`.

## Per requirement
1. Acceptance criterion: PASS/FAIL statement; sharpen the prefilled text.
2. Draft the contract text at the planned target.
3. Add link(s): `{doc, address, commentary, status}`; status covered|partial|deferred|na. Several links allowed; the same address may serve several requirements.
4. No contract address fits → `waiver {status: deferred|na, rationale}`.

## Soft tier
- Soft (`may`) entries accept optional `score` integer 0..10; scaffold keeps a recorded score.
- Score < 0, > 10 or non-integer → `validate` exit 1. Unscored or unlinked soft item counts 0.

## Views
Both directions are clickable: requirement → addresses, address → requirements. Each requirement shows its tier; a soft item shows its score when set.

## Handoff
→ verify with `xref.json` (+ `addresses.json` listing real contract addresses).
