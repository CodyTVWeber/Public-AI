# Contract pipeline rules

## Identity
- Atomic requirement = one list item, table row, or binding sentence (shall/must/required/prohibited/only/permitted/reserves-the-right).
- ID: `<PREFIX>-S<sec>[.<sub>]-<nnn>`; sequence per section/subsection scope; deterministic for identical input.
- Each requirement carries a text `hash`; a link whose `rfp_hash` differs from the current hash is stale and fails verify.
- Lead-ins (text ending `:`) are context, not requirements. Their items inherit the lead-in in `lead_in`.
- Non-binding prose is listed in `skipped_prose`; CLARIFY surfaces it for a human decision. Nothing is dropped silently.

## Tiers
- Names in UI and reports: **Hard requirement** (`tier: "hard"`) and **Soft requirement** (`tier: "soft"`).
- `tier: "hard"`: binding requirement (list item, table row, binding sentence). Strict pass/fail gate.
- `tier: "soft"`, `modality: "may"`: sentence whose only modality is `may` (right, permission, optional item). Graded, never blocking.
- `may not` and `No … may` stay hard prohibitions. Prose with no modality stays in `skipped_prose`.
- Counts report `hard`, `soft`, `total` overall and per section/subsection.
- Soft score: optional integer `score` 0..10 on the soft xref entry. Out-of-range or non-integer score = structural error (blocks).
- Soft item scores 0 when unlinked or unscored. Aggregate: `numerator = sum(scores)`, `denominator = 10 × soft_count`, `ratio = numerator / denominator`, plus percentage.
- Soft items never fail verify (unlinked, empty commentary, dangling address, stale hash on a soft item go to `soft_notes`). Dangling `rfp_id` and invalid score still fail.
- `warnings[]` gets a line when `soft_count > 0` and every soft item scores 0 (high risk the client dislikes the overall submission); exit code unchanged.

## Links
- Many-to-many: one requirement → ≥1 contract addresses; one address → ≥1 requirements.
- Link = `{doc, address, commentary, status}`; status ∈ covered | partial | deferred | na.
- Commentary states how the address fulfills the requirement. Empty commentary fails.
- Requirement without links needs `waiver {status: deferred|na, rationale}` with non-empty rationale.

## Gates
- VERIFY passes only with, for hard-tier requirements: 0 unlinked, 0 empty commentary, 0 dangling RFP IDs, 0 dangling addresses (when `addresses.json` is supplied), 0 stale hashes, 0 structural errors.
- Reference gate (mandatory, review + verify): `node scripts/verify.mjs --refs DOCS_DIR [RFP.txt ...]` checks every inline reference ID across the docs (label IDs such as deliverable, chunk, step and page-range IDs, section references `Section N`/`§N`/`RFP Section N`, exhibit/schedule names and items) against definitions in the source docs (heading addresses, `{shown number}`, list definitions `- D1:`, table row labels, parenthetical labels, numbered deliverable items).
- Reference gate = Definition References (1:N). Output: `reference ID | used-in (file section) | defined-in (file section) | OK|DANGLING|DUPLICATE`. DANGLING = used but never defined, or defined label ID never used outside its definition. DUPLICATE = >1 canonical definition. Default prints only non-OK rows, silent with exit 0 when clean; `--all` prints every row; `--summary` prints counts on stderr. Exit 1 on any DANGLING or DUPLICATE row. Read-only.
- Reference gate passes only with 0 DANGLING and 0 DUPLICATE rows; each remaining row is fixed in the docs source or recorded with a reason.
- PLAN passes only when every requirement ID sits in exactly 1 chunk.
- GENERATE passes only with 0 unresolved placeholders.

## Output
- Outputs are code-built from `variables.json` + templates (DRY: each value defined once).
- Manifest records sha256 of inputs and outputs; no timestamps, so identical inputs yield identical manifests.
- DOCX is built by code (no external tool). PDF needs pandoc; a missing tool is reported as skipped, not faked.

## Language
- Scripts, libs and tests are Node ESM `.mjs` using built-ins only; no npm packages, `package.json` or lockfile; no other language.
- Basis: Public-AI [scripting-languages](../../../shared/scripting-languages.md) (Bash or JavaScript only). Code follows Public-AI clean-code floor: no comments, small files and functions.
- Tests: `*.test.mjs` with `node:test` + `node:assert/strict`, run by `node --test`; a test fails the build if `.py`, `__pycache__` or npm manifests appear.

## Confidentiality
- Local processing only; no network use in scripts.
- Corpus-derived files never enter this repo. `runs/` is git-ignored; prefer an output directory outside the repo.
- `examples/` holds synthetic data only. A grep for client names across the repo returns nothing.

## Reference systems
- One framework, the generic kit `shared/knowledge/` (`createKinds`); `lib/relations.mjs` registers the two kinds and keeps `defineRelation`, `checkRelation`, `summarizeRelation` as thin names; new kind = register + feed nodes `{id, anchors[], members[]}`.
- Requirements References = MANY-TO-MANY (M:N): 1 requirement → many clauses AND 1 clause → many requirements. Data `xref.json`; gate `verify.mjs` (hard-tier); UI `browse.html`/`matrix.html`/`xref/*.html`; report `relations.requirements`.
- Definition References = ONE-TO-MANY (1:N): 1 canonical definition → many references; never M:N. Data = doc text (`lib/refs.mjs`); gate `verify.mjs --refs`.
- ID statuses: OK · DANGLING (used w/o definition, or defined label never used) · DUPLICATE (>1 canonical definition: heading address or list definition `- D1:`; table rows, parenthetical labels, RFP numbered items are secondary, may repeat).
- Goal: 0 dangling, 0 duplicate across layers.

## Requirements References web
- `web.mjs` builds three linked layers: `rfp.html#<id>` → `xref/<rfp-id>.html` → `contracts/<doc>.html#<anchor>`, each linking back.
- Docs are Markdown: `## <address> <title>` = page + clause, `###`+ = clause; the address is the first heading token.
- Site uses relative links only and no external assets (works via `file://` and `serve.mjs`). Every link must resolve to a file + anchor; every rfp/xref/contracts cross-layer link needs a reciprocal link (exit 1 otherwise).
- `rfp.html` and `contracts/<doc>.html` are pure verbatim text (no badges, counts, commentary): each requirement/clause keeps its anchor and a right-side citation marker linking to `xref/<id>.html`; a clause with no references shows nothing extra.
- Marker style: `--markers a` (bracket tags), `b` (right-margin gutter), `c` (parenthetical, default); CSS lives in `lib/web/markers.mjs`.
- Skins: every document page renders one DOM in `web`, `legal` or `plain` (body class `skin-*`; `--skins DOC=skin`; defaults rfp=legal, .html docs=web, Markdown docs=legal) with a Web · Legal · Plain toggle saved per document. Styled-doc stylesheets carry `data-skin-web` and switch off outside `web`. Markers, anchors and links never change with the skin.
- Colors: red text = mandatory (HARD, RFP-side markers), green = met (✓ met, contract-side markers), muted = optional/n/a. No alert boxes, icons or strikethrough; labels stay one or two words.
- `--mount NAME=DIR` copies a companion static portal unchanged into `packages/<name>/`, lists it as an `index.html` card, and its links are checked like every other page.
- `--pdf` writes a companion PDF beside every document page and adds the `HTML | PDF` toggle, Open PDF link and Print button (prints the PDF). Method: `rules/contract-build-method.md`.
- `--labels FILE.json` adds a 1–3 word label beside each marker reference ID (`requirements` map, `clauses` map, or derived from titles); markers also print in companion PDFs.
- `.web-only` content shows in the Web skin only; hidden in Legal, Plain and print.
- `pdf.mjs` prints a document HTML to a sign-ready PDF via headless Chrome (`lib/web/print.mjs`: Letter margins, optional page numbers and running header, break-inside:avoid, web chrome hidden).
- Styled HTML docs (`NAME=path.html`) are kept intact; elements with `data-address` get anchors, `data-xref-slot` spans get markers, a slim nav bar is injected.
- `index.html` is a document library only; matrix.html holds the coverage summary.
- All metadata (HARD = blocking badge; MAY = soft badge with 0–10 score; status; commentary; counts; soft ratio; all-fail warning) lives only in `xref/` and `matrix.html`, which link back to `rfp.html#<id>` and `contracts/<doc>.html#<anchor>`.
- Each document page has a section view selector (default: full continuous document) and a jump bar; hash jumps into a hidden section reveal it.
- Docs: heading `## <address> {<shown number>} <title>`; `- ` bullets; fenced blocks render as preformatted tables.
- `serve.mjs` binds loopback only, blocks path traversal and symlink escape.
