---
name: contract-build
description: Build a contract package from one source. HTML web default, companion Letter PDFs, swappable skins, and Requirements plus Definition cross-references. Never hand-edit generated output.
min-tier: standard
---

# contract-build

One codebase generates every output. Method: [contract-build-method](rules/contract-build-method.md). Invariants: [contract-pipeline](rules/contract-pipeline.md). Runbook: [README](README.md).

New RFP work: `scripts/emit-rfp.mjs <RFP.txt>` → `.ai/intake/signals.jsonl` → [`request`](../request/request.md). Dissect and later stages run after that entry.

## Outputs

- HTML web default, plus a companion print/sign-ready Letter PDF (`Page N of M`) beside each document page
- Skins: `web`, `legal`, `plain` (`--skins`, `--theme` where the script exposes it)
- Plain parenthetical source markers
- Requirements references, many-to-many, and Definition references, one-to-many
- `matrix.html` filter and search

## Gates

`node --test` in this directory. `scripts/verify.mjs` exits 0. Verbatim integrity: source tokens stay in order on each document page. Generated HTML, PDFs, and zips are never hand-edited. Change source, templates, or scripts, then rebuild.

Stage skills: `contract-dissect`, `contract-clarify`, `contract-plan`, `contract-implement`, `contract-verify`, `contract-generate`.

Client obligations: [contract-client](../review/contract-review/contract-client.md).
