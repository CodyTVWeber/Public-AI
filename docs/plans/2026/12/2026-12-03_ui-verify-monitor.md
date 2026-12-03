# UI issues in verify, live look in monitor

Date: 2026-12-03
**Branch:** `feat/ui-verify-monitor`
**Status:** done

## Context

User direction: verify also calls out UI issues; monitor visits the live site to check how it looks.

| Piece | Path | Today |
|---|---|---|
| `verify-ui` | `skills/development/build/verify-ui/` | Assembles PR proof only |
| `monitor-ui` | `skills/development/ship/monitor-ui/` | Logs only; "do not drive a browser" |
| `success` predicate | `skills/development/shared/success/scripts/definitions.json` | `ui` deployed evidence `log` |
| Bars | `skills/development/shared/{ui,ui-craft,ui-interaction}/` | Build and review bars, cheat sheet, fidelity |
| `review-ui` | `skills/development/review/review-ui/` | Reads the diff; no rendered screen |

No tracked script drives a browser. Read from: `origin/main` `15997d6`.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | `ui-capture.mjs`, `ui-diff.mjs` in `skills/development/shared/ui/scripts/` | Two consumers (verify-ui, monitor-ui) → `shared/`; `ui` already owns UI scripts |
| D2 | Playwright resolved from the cwd project, then the script dir; absent → install hint, exit 4 | Never vendored; product repos already carry it |
| D3 | `ui-diff.mjs` decodes PNG with `node:zlib` | Diff and its tests run without a browser or a dependency |
| D4 | Capture runs the deterministic checks in page: console errors, failed requests, broken images, clipped text, horizontal overflow, layout shift, contrast on solid backgrounds, axe when the project has `axe-core` | Scripts first; AI judges only the rest |
| D5 | Findings: severity `bug` or `suggestion`; verify lists them on the PR, never fixes; bugs route to Implement via the verify-round loop | Verify assembles; implement writes |
| D6 | monitor-ui: public URL or a provided read-only session only; `exact` → pixel diff with threshold, `partial`/`reference` → AI judgment | Read-only; fidelity levels from `figma-fidelity` |
| D7 | `ui` deployed predicate: route `logging`, evidence `log` + `image` | Live look joins the log signal without a second route |

## Concrete steps

| # | Commit | Paths | Done when |
|---|---|---|---|
| 1 | Plan | this file | Committed |
| 2 | Scripts + tests | `shared/ui/scripts/{ui-capture,ui-diff}.mjs`, `lib/`, `tests/` | Pure tests pass; browser tests skip without Playwright |
| 3 | Skills + docs | `verify-ui`, `monitor-ui` (+ `references/`), one-line pointers in `verify-change`, `monitor`, `success`; `definitions.json`; `AGENTS.md` rows | Bodies ≤ ~60 lines; checks green |

## Risks

- In-page contrast skips gradients and images: reported as unknown, AI judges
- Pixel diff flags dynamic content (dates, ads); `--mask` selectors and threshold carry it

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

Acceptance criteria:

- AC-1: `ui-diff.mjs` prints ratio and verdict; over threshold exits 1, identical exits 0
- AC-2: `ui-capture.mjs` without Playwright prints the install hint and exits 4

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `node --test skills/development/shared/ui/scripts/tests/ui-diff.test.mjs` passes | script |
| system | critical | AC-2 | `node --test skills/development/shared/ui/scripts/tests/ui-capture.test.mjs` passes | script |

## Out of scope

- Auth flows or login automation for monitor
- Visual baselines stored in git (media stays on the PR)
- Vendoring Playwright or axe
