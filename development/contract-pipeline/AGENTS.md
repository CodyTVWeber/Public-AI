# AGENTS.md

Entry point. Agent-specific files only point here; edit rules here and in `rules/`.

## Domain: `contract`
Public-AI flow `align → plan → implement → review → verify → deploy` applied to contracts/RFPs instead of code.
RFP entry is `scripts/emit-rfp.mjs` → `.ai/intake/signals.jsonl` → `request`. CLARIFY is part of align. GENERATE is the contract build/output analog of deploy.
Stage mapping, scripts, and gates: [README](README.md#stage-mapping-public-ai-contract).

Reference systems (generic kit [shared/knowledge](../../shared/knowledge/README.md); `lib/relations.mjs` registers Requirements and Definitions): Requirements References = M:N (requirement ↔ clauses, many both ways, `xref.json`) · Definition References = 1:N (1 canonical definition → many references, `lib/refs.mjs`, never M:N). UI names: "Requirements References" (URLs `browse.html` `matrix.html` `xref/*.html` stable) · "Definition References" (`web.mjs --defs DOCS`: `defs.html` browser + `def/<id>.html` canonical definition + every reference, deep-linked). Both browsers + detail headers share the kit's `ref-ui.mjs` (cards, filters, search script, CSS); never mix definition IDs into Requirements References.

Stage skills: `skills/contract-dissect`, `skills/contract-clarify`, `skills/contract-plan`, `skills/contract-implement`, `skills/contract-verify`, `skills/contract-generate`.
Tiers: `hard` = Hard requirement, binding (strict gate) · `soft` = Soft requirement, "may" statement (scored 0–10, aggregate ratio, warning when all 0, never fails verify except structural errors).
Artifacts (JSON, schemas in `schemas/`): requirements → decisions → plan → xref → coverage-report; variables → documents.

## Scripting language
- Node ESM `.mjs`, built-ins only (`node:fs`, `node:util`, `node:crypto`, `node:zlib`, `node:test`, `node:assert`). No npm dependencies, `package.json` or lockfile.
- Source: Public-AI [scripting-languages](../../shared/scripting-languages.md) (scripts are Bash or JavaScript; JS = Node ESM `.mjs`; built-ins first; tests `*.test.mjs` via `node --test`). Other languages are not used here.
- Public-AI code floor: no comments (names/extraction instead), file ≤ ~200 lines, function ≤ ~40 lines, nesting ≤ 3.
- Layout: `scripts/*.mjs` thin CLIs; `lib/` logic; `tests/*.test.mjs`.

## Rules
- Invariants: `rules/contract-pipeline.md` (atomic IDs, many-to-many links, 0-orphan gate, DRY code-built outputs).
- Build method: `rules/contract-build-method.md` (code-built HTML + companion PDFs, skins, `.web-only`, HTML | PDF toggle, gates).
- Scripts decide the checks they cover; do not re-check by hand. Exit codes: 0 ok, 1 gate failed, 2 usage, 3 bad input.
- Generated output is never hand-edited; change variables/templates/scripts and rebuild.
- Docs are Current (present tense, no time-relative words) or Dated (`YYYY-MM-DD-*`, immutable).
- Telegraphic AI files; one source of truth per fact (`lib/common.mjs` holds shared constants).

## AI tools, confidentiality, personnel
Standing obligations: [contract-client](../review/contract-review/contract-client.md).
Corpus inputs and outputs live outside this tree (or in git-ignored `runs/`). Only synthetic examples live in `examples/`. Scripts make no network calls.
