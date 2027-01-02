---
name: verify-ui
description: PR proof for a UI change plus a UI issue pass on the rendered screens, including config-selected UI critics (default era + anti-ai-slop), via the shared success predicate. Use when verify-change dispatches a UI diff before merge.
---

# Verify UI

Timing: pull request, before merge.

Mode comes from `verify-change_resolve.sh` field `ui_verify` (`none` \| `lite` \| `full`), defaulting from `.ai/verify.json` `profile`. `none` → skip this skill. An explicit user request for full verify overrides the repo default for that run. Risk depth from [tier-depth](../../../shared/tier-depth.md): take the stricter of profile `ui_verify` and depth; hooks/CI stay on.

## Tier depth (UI evidence)

| Depth | Captures | Video |
|---|---|---|
| fast | one after screenshot for copy/wording; skip when docs-only | none |
| low | ≤ `lite` (desktop + mobile); copy-only stays one after | none unless behavior |
| medium | before/after + viewports per profile | when click, type, motion, or sequence |
| high | full captures, schemes, viewports | required for behavior; walkthrough when profile `full` |

Critics: none at `fast`/`low`; per profile at medium; full resolved critics at high when profile is `full`. Canonical table: [tier-depth](../../../shared/tier-depth.md#ui-evidence).

Floor: [ui](../../shared/ui/ui.md) / [ui-design](../../plan/ui-design/ui-design.md). Naive-user journeys (when depth and profile call for behavior proof): run `run/journeys` ([run-modes](../../../shared/run-modes.md); boots `dev-mock`). A browser driver uses visible labels, roles, and placeholders only — never ids or store knowledge — tries bad input, and keeps video plus screenshots with the other captures. Catches free-text foreign keys, bare error codes, terminology leaks, and detached checkboxes.

Match rendered original ([match-legacy-ui](../../plan/ui-design/references/match-legacy-ui.md)): proof = rendered crawl pairs (narrow + wide, error states), not source CSS alone; login (server and post-sign-out), signed-in chrome, muted-on-dark contrast, focus/labels/required, empty/loading/error, header wrap at narrow; restyle proof is chrome-only.

Display: no raw foreign keys, enum constants, or ISO timestamps in captures; searchable combobox over `{value, label}`; one enum→label/tone helper; locale dates.

Day-one blocks when forms, search, or upload ship: FileField, inline search row, CSS `::after` required marks (opt-out where the accessible name must stay exact).

Form errors: every form-endpoint error path content-negotiates (validation and outer catch); proof = HTML form POST and JSON POST on each path.

Terminology: per-app source-scan with a configured term list passes; missing when the app has user-facing copy = bug.

## Command

```bash
development/shared/success/scripts/define.sh --type ui --where local
```

## Boot

Default local boot for captures: `run/dev-mock` ([run-modes](../../../shared/run-modes.md)). Print the URL from that preset, then capture. CI smoke stays `run/preview-mock` plus a health check.

## Route and evidence

Route is PR Proof. Evidence kinds come from stdout `evidence` (for example `image`, `video`, `log`, `diagram`). Put captures in the PR Proof table. A runtime change also has a **Diagram** section.

## Modes

| `ui_verify` | Captures | Critics | Skips |
| --- | --- | --- | --- |
| `none` | none | none | whole skill |
| `lite` | before/after desktop 1280×800 and mobile 390×844; **Try it** in the PR body | none | `--scheme both` dark-mode diff; walkthrough scroll video; all AI critics (including [era](../../shared/ui/references/ui_era-critic.md) and [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md)) |
| `full` (default for `app`) | full capture path below | resolved ui-config `critics` (default era + anti-ai-slop) | none |

## UI issue pass

Render the changed screens, run the scripts, then judge what they cannot see. Procedure: [ui-issues](references/ui-issues.md). From the project under test (app cwd).

1. Project Playwright tests: a `playwright.config.*` or `@playwright/test` in `package.json` → run that project's Playwright script (`npx playwright test`, or the `package.json` script that wraps it). Non-zero → fail. No config → skip this step
2. Load nearest [ui-config](../../shared/ui-config/ui-config.md) (`.ai/ui/config.json`); run its pre-ship gate (capture, tokens/chrome align, resolved `critics`). Config present and invalid → fail. `lite` still loads config for capture/tokens when present; it does not run resolved critics
3. Capture: `full` uses `development/shared/ui/scripts/ui-capture.mjs <url>... --out <dir> --scheme both` plus each extra plan viewport. `lite` uses the same script without `--scheme both` (light only). Defaults are mobile 390×844 and desktop 1280×800; always capture those two and open the PNGs. `--wait-for <selector>` for async content (map, chart) so the shot is never a loading state. Exit 4 → print its install hint on the PR; skip the pass, never vendor Playwright into this pack
4. Script findings stand as emitted ([deterministic-checks](../../../shared/deterministic-checks.md))
5. AI judgment on the PNGs against the plan's **Design** section at its fidelity, resolved ui-config tokens/chrome, [ui-interaction](../../shared/ui-interaction/ui-interaction.md), [ui-craft](../../shared/ui-craft/ui-craft.md), the [cheat sheet](../../shared/ui/references/interface-cheatsheet.md), and the design-system rule. In `full` mode, required critics = resolved `critics` (default [era](../../shared/ui/references/ui_era-critic.md) + [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md); optional [lovability](../../shared/ui/references/ui_lovability-critic.md), [motion](../../shared/ui/references/ui_motion-critic.md), [journey-progress](../../shared/ui/references/ui_journey-progress-critic.md), [peak-end](../../shared/ui/references/ui_peak-end-critic.md), [audio-craft](../../shared/ui/references/ui_audio-craft-critic.md), [progressive-learning](../../shared/ui/references/ui_progressive-learning-critic.md), [user-guidance](../../shared/ui/references/ui_user-guidance-critic.md)). Skip any listed = bug. In `lite` mode, skip those critics
6. PR gets a **UI issues** list (severity `bug` or `suggestion`). Never fix here. A `bug` → verify-round back to Implement ([verify-change](../verify-change/verify-change.md) Chain). `lite` still lists script findings; it does not invent critic bugs for skipped critics

Keep the PNGs: monitor-ui diffs PROD against them when monitor runs.

## Phone geometry fuzzer

`toBeVisible()` and `naturalWidth > 0` are insufficient. Every web or PWA app verifier or fuzzer sweeps all screens plus open drawers and modals at small (`375×667`) and standard (`390×844`) phone viewports, under normal motion and `prefers-reduced-motion: reduce`, and asserts:

1. Zero z-index or bounding-box overlap between open drawers/modals and underlying header controls (no sliced header bleed-through)
2. Zero element or content clipping past its container or footer
3. Dynamic cursor or playhead stays inside its active target's rendered rect on every row or line (no cumulative Y-drift)
4. Progress-bar fill height > 0 and accurate scale under `prefers-reduced-motion: reduce`
5. Map or icon nodes meet a minimum image-to-node fill ratio (≥55–65%)
6. Offline or PWA apps: 100% background service-worker cache coverage of app assets

## Uploads

Images and video: `development/build/verify-change/scripts/verify-change_upload-evidence.mjs`, never `glab api .../uploads -F file=@` (HTTP 400). Paste the returned `![alt](url)` into the PR body so it renders inline ([inline-media](../verify-change/references/inline-media.md)). Local paths and cloud-agent artifact URLs fail `proof-check.sh`.

## Components not yet wired into a page

The change adds components; a later PR wires them in, so no screen shows them yet.

- Proof is a script row: the visible-text diff of the affected pages before and after (identical), plus one after screenshot
- Name the later PR that carries the rendered proof
- No before/after image pair: it fails as byte-identical

## Upstream outage

Test service down: retry once, then `not verified: <service> <status or timeout> at <UTC time>` in Proof; keep what rendered; never fake a capture ([verify-change](../verify-change/verify-change.md) Upstream outage).

## Cross-layer

Record `cross_layer` from stdout. Do not reconcile layers here.

## Not here

Database, backend, and client changes use other skills or the parent playbook. See [`verify-change`](../verify-change/verify-change.md) Change types.
