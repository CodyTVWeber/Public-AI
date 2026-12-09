# Explain-steps skill

Date: 2026-12-09
**Branch:** `cursor/explain-steps-d875`
**Status:** implemented

## Context

Add an illustrated step-by-step explainer PDF skill for non-technical people. Workflow: plain-word steps, read-only screenshots, Pillow marks, US Letter landscape PDF, pdftoppm look, cover note.

Align skipped: task names the workflow, scripts, language gate, and privacy bar. Host cannot wait.

Read from: `origin/main`.

User: ready-for-review PR; do not push `main`; do not merge.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Explainer | Illustrated step PDF (`explain-steps`) | Animated HTML of a bug path (`explain-code`) |
| Spec | JSON or YAML: steps, images, marks, captions, sources | OpenAPI spec |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Skill home | `understand/explain-steps/` (explain, beside `explain-code`) | `writing/` (outbound like `presentation`; the job is explain) |
| Language | Python + Pillow + reportlab, `.languageexempt` `^understand/explain-steps/.*\.py$` | Port to JS (no built-in draw/PDF; a JS dep pin fails privacy) |
| Tests | Bash `*.test.sh` driving Python; synthetic PNG in tmp | Committed images |
| Class | `other`, also `assistant` bundle | `core` |
| Mark colors | `kind` go\|warn\|issue in `MARK_KIND`; one line in [density](../../../../shared/density.md) | Hardcoded red on every mark |

## Why this approach

Pillow annotation and reportlab pages are the proven scripts. The pack's floor is Bash or JavaScript; the exemption path is the listed regex. Spec in, PDF out. No client names, no committed pixels.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| explain-steps | Skill, scripts, tests, catalog | support ~400, docs ~80 | none | `understand/explain-steps/`, `CATALOG.md`, `repo/setup-repo/assets/skills-manifest.json`, `start-here/SKILL.md`, `understand/README.md`, `shared/skills-tree.md`, `docs/glossary.md`, `.languageexempt` |

## Concrete steps

1. Generic `explain-steps_annotate.py`, `explain-steps_pdf.py`, `explain-steps_build.sh`, `explain-steps_check.sh` from a JSON/YAML spec.
2. Skill procedure: words → read-only screens → annotate → PDF → pdftoppm look → cover note.
3. Catalog, manifest `other` + assistant, start-here, skills-tree, glossary, self-skill links.
4. Tests: synthetic image, pixel keep, landscape pages, captions, SOURCES, YAML.
5. `check-copies.sh --fix`. `node repo/install-self-skills.mjs`. lint-docs, privacy `--strict`, `repo/run-all.sh --changed origin/main`.

## Risks

- Pillow/reportlab absent → tests skip with `SKIP python`
- YAML subset parser, not full YAML

## Acceptance criteria

- AC-1: Spec in, annotated PNGs and US Letter landscape PDF out, one step per page
- AC-2: Badges sit in pad; unmarked pixels unchanged
- AC-3: Vendor screens captioned; SOURCES written; no committed images
- AC-4: Catalog, manifest, start-here, self-skill links

## Monitoring plan

No runtime product: monitoring skipped.

## Verification

No deployed product: pyramid skipped. Proof is `scripts/tests/explain-steps_build.test.sh`.

## Out of scope

- Merge to `main`
- Vendor hook adapters
- Committed screenshots or PDFs
- Image generation
