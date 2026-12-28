---
name: verify-ui
description: PR proof for a UI change plus a UI issue pass on the rendered screens, including config-selected UI critics (default era + anti-ai-slop), via the shared success predicate. Use when verify-change dispatches a UI diff before merge.
---

# Verify UI

Timing: pull request, before merge.

## Command

```bash
development/shared/success/scripts/define.sh --type ui --where local
```

## Route and evidence

Route is PR Proof. Evidence kinds come from stdout `evidence` (for example `image`, `video`, `log`, `diagram`). Put captures in the PR Proof table. A runtime change also has a **Diagram** section.

## UI issue pass

Render the changed screens, run the scripts, then judge what they cannot see. Procedure: [ui-issues](references/ui-issues.md). From the project under test (app cwd).

1. Project Playwright tests: a `playwright.config.*` or `@playwright/test` in `package.json` → run that project's Playwright script (`npx playwright test`, or the `package.json` script that wraps it). Non-zero → fail. No config → skip this step
2. Load nearest [ui-config](../../shared/ui-config/ui-config.md) (`.ai/ui/config.json`); run its pre-ship gate (capture, tokens/chrome align, resolved `critics`). Config present and invalid → fail
3. `development/shared/ui/scripts/ui-capture.mjs <url>... --out <dir> --scheme both` plus each extra plan viewport. Defaults are mobile 390×844 and desktop 1280×800; always capture those two and open the PNGs. `--wait-for <selector>` for async content (map, chart) so the shot is never a loading state. Exit 4 → print its install hint on the PR; skip the pass, never vendor Playwright into this pack
4. Script findings stand as emitted ([deterministic-checks](../../../shared/deterministic-checks.md))
5. AI judgment on the PNGs against the plan's **Design** section at its fidelity, resolved ui-config tokens/chrome, [ui-interaction](../../shared/ui-interaction/ui-interaction.md), [ui-craft](../../shared/ui-craft/ui-craft.md), the [cheat sheet](../../shared/ui/references/interface-cheatsheet.md), and the design-system rule. Required critics = resolved `critics` (default [era](../../shared/ui/references/ui_era-critic.md) + [anti-ai-slop](../../shared/ui/references/ui_anti-ai-slop-critic.md); optional [lovability](../../shared/ui/references/ui_lovability-critic.md), [motion](../../shared/ui/references/ui_motion-critic.md), [journey-progress](../../shared/ui/references/ui_journey-progress-critic.md), [peak-end](../../shared/ui/references/ui_peak-end-critic.md), [audio-craft](../../shared/ui/references/ui_audio-craft-critic.md), [progressive-learning](../../shared/ui/references/ui_progressive-learning-critic.md), [user-guidance](../../shared/ui/references/ui_user-guidance-critic.md)). Skip any listed = bug
6. PR gets a **UI issues** list (severity `bug` or `suggestion`). Never fix here. A `bug` → verify-round back to Implement ([verify-change](../verify-change/verify-change.md) Chain)

Keep the PNGs: monitor-ui diffs PROD against them.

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
