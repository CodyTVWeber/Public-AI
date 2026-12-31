# contract-pipeline

Public-AI `align → plan → implement → review → verify → deploy` applied to contracts/RFPs.
New RFP work enters through `scripts/emit-rfp.mjs` onto `.ai/intake/signals.jsonl`. Full chain starts at `request`.
After request, this package parses the RFP into atomic requirements, records decisions, plans, links each requirement to contract addresses with commentary, proves coverage, and builds contract documents from code.

## Stage mapping (Public-AI ↔ contract)
| Contract stage | Public-AI stage | Script | Gate |
|---|---|---|---|
| 0 ENTRY | intake → request | `scripts/emit-rfp.mjs` | admitted signal on `.ai/intake/signals.jsonl` |
| 1 DISSECT | align (part 1) | `scripts/dissect.mjs` | inventory counts reviewed; parser warnings 0 |
| 2 CLARIFY | align (part 2) | `scripts/clarify.mjs` | `--validate` exit 0 |
| 3 PLAN | plan | `scripts/plan.mjs` | every ID in exactly 1 chunk (`--check` exit 0) |
| 4 IMPLEMENT | implement | `scripts/implement.mjs` | `validate` exit 0 |
| 5 VERIFY | review + verify | `scripts/verify.mjs` | hard: 0 orphans, 0 dangling, exit 0 · soft: 0–10 score ratio, non-blocking · `--refs` (Definition References, 1:N): 0 dangling, 0 duplicate; web pages via `web.mjs --defs` (`defs.html`, `def/<id>.html`) · `relations.requirements` (Requirements References, M:N) in report |
| 6 GENERATE | deploy analog (build/output) | `scripts/generate.mjs` | 0 unresolved `{{var}}`, manifest sha256 |
| WEB (review aid) | review | `scripts/web.mjs` (+ `addresses.mjs`, `serve.mjs`) | 0 broken links, 0 missing back-links (rfp ↔ xref ↔ contracts) |

CLARIFY belongs to align. VERIFY covers review (proof pass over every link) and verify (script gate).
Hard requirements = binding (strict gate). Soft requirements = "may" statements, scored 0–10 and aggregated as a ratio; never fails verify except structural errors.

## Usage
```
node scripts/emit-rfp.mjs RFP.txt                 # admit RFP signal; then request
node scripts/dissect.mjs RFP.txt --out OUT/            # requirements.json, inventory.md
node scripts/clarify.mjs OUT/requirements.json --out OUT/       # questions.md, decisions.json
node scripts/clarify.mjs OUT/requirements.json --validate OUT/decisions.json
node scripts/plan.mjs OUT/requirements.json --decisions OUT/decisions.json --out OUT/   # plan.json, plan.md
node scripts/implement.mjs scaffold OUT/requirements.json --out OUT/   # xref.json
node scripts/implement.mjs render OUT/requirements.json OUT/xref.json --out OUT/   # xref.md, xref.html
node scripts/verify.mjs OUT/requirements.json OUT/xref.json --addresses addresses.json --out OUT/
node scripts/addresses.mjs --docs A=a.md,B=b.md --out OUT/   # addresses.json from doc headings
node scripts/web.mjs --requirements OUT/requirements.json --xref OUT/xref.json --docs A=a.md,B=b.md --addresses OUT/addresses.json --rfp RFP.txt --out OUT/site/ [--markers a|b|c] [--skins DOC=web|legal|plain,...] [--mount NAME=DIR,...] [--pdf] [--labels LABELS.json] [--serve]
node scripts/pdf.mjs --html DOC.html --out DOC.pdf [--header TEXT] [--page-numbers on|off]
node scripts/serve.mjs OUT/site/ --port 8765   # loopback only; self-contained, copy alone
node scripts/generate.mjs --variables variables.json --template template.md --out BUILD/ --formats md,html,pdf,docx
```
Every script supports `--help`. Exit codes: 0 ok, 1 gate failed, 2 usage, 3 bad input.

## Requirements
Node ESM, no npm install. Optional: `pandoc` for PDF.

## Self-test
```
node --test
```
Runs all six stages end to end on `examples/` (synthetic data).

## Layout
`AGENTS.md` entry · `rules/` invariants · `skills/contract-<stage>/SKILL.md` · `scripts/` CLIs (Node ESM `.mjs`) · `lib/` modules · `schemas/` JSON Schema · `examples/` synthetic · `tests/`.

## AI tools disclosed
Grok Bot, Cursor, Grok.

## Data handling and ownership
Standing obligations: [contract-client](../review/contract-review/contract-client.md).
Corpus inputs and outputs stay outside this tree (`runs/` is git-ignored). `examples/` is synthetic. Scripts make no network calls.
