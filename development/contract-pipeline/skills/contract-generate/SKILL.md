---
name: contract-generate
description: Contract build/output stage (deploy analog). Build contract documents from variables.json plus templates by code, never by hand; fail on unresolved placeholders; emit sha256 manifest.
disable-model-invocation: true
---

# contract-generate
Public-AI stage: deploy analog (build/output). Script: `scripts/generate.mjs`.

## Run
`node scripts/generate.mjs --variables variables.json --template template.md --out BUILD/ --name contract --formats md,html,pdf,docx`

## Rules
- Every fact (names, fees, dates, terms) lives once in `variables.json`; templates use `{{var}}` / `{{group.key}}`.
- Any unresolved placeholder → exit 1, nothing written.
- Never hand-edit outputs; edit variables/templates/scripts and rebuild.
- `manifest.json`: sha256 of inputs and outputs, skipped formats with reason, unused variables. No timestamps.
- DOCX is built by code (`lib/docx.mjs`, no tool needed). PDF needs pandoc; missing tool → reported as skipped.

## Order
Run only after verify exits 0. Clause numbers referenced by xref addresses come from the same templates.
