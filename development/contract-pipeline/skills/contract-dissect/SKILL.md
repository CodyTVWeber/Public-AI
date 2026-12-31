---
name: contract-dissect
description: Align part 1 for contracts. Parse a plain-text RFP into atomic requirements with stable IDs and a section inventory. New RFP work enters via emit-rfp then request first.
disable-model-invocation: true
---

# dissect (align 1)
Public-AI stage: align. Script: `scripts/dissect.mjs`.
Entry for a new RFP: `node scripts/emit-rfp.mjs RFP.txt` → `.ai/intake/signals.jsonl` → `request`. Run dissect after that request starts align.

## Run
`node scripts/dissect.mjs RFP.txt --out OUT/ [--prefix RFP] [--strict]`

## Output
- `requirements.json` (schema `schemas/requirements.schema.json`): requirements, sections, counts, skipped_prose, source sha256.
- `inventory.md`: counts by section/subsection/kind, skipped prose, parser warnings.

## Parse rules
- Numbered upper-case headings = sections; `N.M Title` = subsections; short title-case lines = minor headings.
- Atomic = bullet, numbered item, sub-bullet, table row, binding sentence (shall/must/required/prohibited/only/permitted/reserves-the-right).
- Lead-in ending `:` = context; its sub-bullets are atomic. Hard-wrapped lines and hyphen breaks are rejoined.
- "may" sentence with no other modality = soft item (`tier: "soft"`, `modality: "may"`); all other atomic items `tier: "hard"`.
- Non-binding prose (no binding or may modality, footers) goes to `skipped_prose` (never dropped).
- Counts: `hard`, `soft`, `total` overall and per section, in `requirements.json` and `inventory.md`.

## Done when
- Warnings 0 (or each explained); `--strict` exit 0.
- Reviewer spot-checks inventory counts per section against the source and reads `skipped_prose`.
- Never hardcode client strings in the parser; fix the rule, not the data.

## Next
→ clarify with `requirements.json`.
