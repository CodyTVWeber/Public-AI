---
name: contract-clarify
description: Contract intake, align part 2. Flag ambiguous, deferred and open-choice requirements as questions and record human decisions as structured data.
disable-model-invocation: true
---

# clarify (align 2)
Public-AI stage: align (second half of the same stage as dissect). Script: `scripts/clarify.mjs`.

## Run
- Scaffold: `node scripts/clarify.mjs OUT/requirements.json --out OUT/` → `questions.md`, `decisions.json`.
- Validate: `node scripts/clarify.mjs OUT/requirements.json --validate OUT/decisions.json` (exit 1 on gaps).
- Re-running keeps recorded answers (merge by `rfp_id`).

## Flags
vague (appropriate, reasonable, sufficient…) · deferral (future, optional, separately priced…) · choice (or equivalent, unless, preferably…).

## Decision record
`{id, rfp_id, flags, question, state: decided|defer|na, decision, decided_by, rationale}` — all fields required once answered.
`defer`/`na` decisions move the requirement to DEFERRED/NA chunks in plan.

## Rules
- Ask per [bias-to-action](../../../../shared/bias-to-action.md#ask-only-on-a-real-blocker); prior decisions or source text that answer → state the default.
- `questions.md` ends with skipped non-binding prose; confirm none is binding.

## Handoff
→ plan with validated `decisions.json`.
