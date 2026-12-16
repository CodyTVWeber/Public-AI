---
name: contract-plan
description: Contract plan stage. Map every atomic requirement ID to a sequenced chunk and fail on unmapped, duplicate or unknown IDs.
disable-model-invocation: true
---

# contract-plan
Public-AI stage: plan. Script: `scripts/plan.mjs`.

## Run
- Scaffold: `node scripts/plan.mjs OUT/requirements.json --decisions OUT/decisions.json --out OUT/` → `plan.json`, `plan.md`.
- Check edited plan: `node scripts/plan.mjs OUT/requirements.json --check OUT/plan.json`.

## Plan shape
`chunks[{id, order, title, targets[], depends_on[], requirement_ids[]}]`. Scaffold = 1 chunk per top-level section in order; `targets` names target documents/sections (fill in).

## Done when
- `--check` exit 0: every requirement in exactly 1 chunk; no unknown IDs; dependencies exist.
- Each chunk has targets and sequence rationale before implement starts.

## Handoff
→ implement per chunk.
