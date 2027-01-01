# UI issue pass

Rendered-screen check in [verify-ui](../verify-ui.md). [review-ui](../../../review/review-ui/review-ui.md) reads the diff; this pass reads the pixels. Scripts: `development/shared/ui/scripts/` (`--help` owns flags, output, exit codes).

## Inputs

| Input | From | None |
|---|---|---|
| URLs | Plan **Where** or PR Where: default `run/dev-mock` URL ([run-modes](../../../../shared/run-modes.md)), else local preview | App cannot run here → say so on the PR; skip the pass |
| Viewports | Plan **Design** section. Always also 390×844 and 1280×800 | Script default: mobile 390×844, desktop 1280×800 |
| Schemes | `--scheme both` | Dark PNG matches light (`ui-diff.mjs` ratio 0) → one note: no dark theme |
| Session | Fake test user via `--storage-state` | Public screens only |
| Reference | **Design source of truth** frames (Figma `get_screenshot` at the same viewport) | Design system decides |

Fake or local data only. Dynamic regions (clocks, avatars, ads) → `--mask <selector>`.

## Run

1. Base branch build: `ui-capture.mjs <url>... --out <tmp>/before ...`; this branch: `--out <tmp>/after` with the same flags. Same flags = same file names
2. `ui-diff.mjs <tmp>/before/<png> <tmp>/after/<png> --out <tmp>/diff-<png>` per pair: red where the plan expects no change is a finding
3. `exact` frame: `ui-diff.mjs <frame.png> <after.png> --threshold <plan value, else default>`. Fail = `bug`
4. Keep `<tmp>/after` for monitor-ui. Upload PNGs (`verify-change_upload-evidence.mjs`) so they render inline; never commit them on the product branch

## Script findings

`report.json` per capture: `findings[]` `{severity, check, where, detail}`, `contrastUnknown`. Copy them to the list as emitted. `axe: absent` → AI covers labels, roles, and names by eye.

## AI judgment

Only what no script saw:

| Source | Look for |
|---|---|
| Fidelity | `exact`: layout, spacing, type, copy vs frame. `partial`: agreed parts only. `reference`: none |
| [ui-interaction](../../../shared/ui-interaction/ui-interaction.md) | One job, one primary, states (empty, loading, error, success, long text, narrow), visible focus |
| [ui-craft](../../../shared/ui-craft/ui-craft.md) | One focal point, one accent, spacing scale, radii, overhead light |
| [ui-config](../../../shared/ui-config/ui-config.md) | Nearest `.ai/ui/config.json`: tokens, chrome, avoid; no duplicate nav/modals |
| [Cheat sheet](../../../shared/ui/references/interface-cheatsheet.md) | Type, color, copy, hero SVG `meet`, button specificity, font CDN |
| Capture | Open the 390×844 and 1280×800 PNGs |
| Phone geometry | Invariants in [verify-ui](../verify-ui.md#phone-geometry-fuzzer): overlap, clip, playhead, reduced-motion bar, node fill, SW cache |
| [Era critic](../../../shared/ui/references/ui_era-critic.md) | Primary era, mixed-era drift, clunky flags, 2020s fixes. Skip when listed = bug |
| [Anti-AI-slop critic](../../../shared/ui/references/ui_anti-ai-slop-critic.md) | Visual tells only; score 0–10 and Low/Med/High. Skip when listed = bug |
| [Lovability critic](../../../shared/ui/references/ui_lovability-critic.md) | Warmth + intrinsic gate; score 0–10 and Low/Med/High. Skip when listed = bug |
| [Motion critic](../../../shared/ui/references/ui_motion-critic.md) | Purposeful timing; score 0–10 and Low/Med/High. Skip when listed = bug |
| [Journey-progress critic](../../../shared/ui/references/ui_journey-progress-critic.md) | Determinate bars, milestones, endowed start. Skip when listed = bug |
| [Peak-end critic](../../../shared/ui/references/ui_peak-end-critic.md) | Tiered celebrations + clean endings. Skip when listed = bug |
| [Audio-craft critic](../../../shared/ui/references/ui_audio-craft-critic.md) | Earcons, phase stop, TTS restraint (sound apps). Skip when listed = bug |
| [Progressive-learning critic](../../../shared/ui/references/ui_progressive-learning-critic.md) | Mastery, spacing, interleave, review-as-play. Skip when listed = bug |
| [User-guidance critic](../../../shared/ui/references/ui_user-guidance-critic.md) | Value-first guidance, one next step, right-time cues, device fit. Skip when listed = bug |
| Design-system rule | Each hard rule it bans |
| `contrastUnknown` > 0 | Text on images or gradients |

## Severity

| `bug` | `suggestion` |
|---|---|
| Script `bug`; blocks the job; misses a contrast or hit-area floor; breaks a design-system hard rule; departs from an `exact` frame; skip of a listed critic | Everything else (`clunky`, critic `high` = suggestion; critic `med` = nit; `system` listed, not raised) |

## PR

Under **Proof**: `### UI issues`, table Severity · Check · Where (screen, viewport, scheme, selector) · Detail · Source (`script` or `judgment`). Paste each listed critic's table (from resolved `critics`), then map non-`pass` / non-`low` rows into this list (`judgment`). None → `UI issues: none`.

- Never fix in verify
- Any `bug` → verify-round to Implement with the list ([verify-change](../../verify-change/verify-change.md) Chain); recapture after the fix
- `suggestion` stays on the PR for the reviewer
