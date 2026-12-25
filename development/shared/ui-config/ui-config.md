---
name: ui-config
description: Per-app UI look as one `.ai/ui/config.json` (nearest ancestor), plus a shared pre-ship quality gate. Use from ui, ui-craft, or verify-ui when building or verifying screens so every AI on an app shares one source of truth.
argument-hint: "[app path or screen]"
---

# UI config

One config per app. Many AIs on one app share it. Different apps keep distinct looks.

## Resolve

Nearest ancestor of the touched path: `<dir>/.ai/ui/config.json`, walk up to the repo root. App file overrides repo-root `.ai/ui/config.json`. Absent → say so; fall back to [ui-lists](../ui/references/ui-lists.md) and skill defaults.

```bash
node development/shared/ui-config/scripts/check-ui-config.mjs --path <app-or-screen>
node development/shared/ui-config/scripts/check-ui-config.mjs --file <path/to/config.json>
node development/shared/ui-config/scripts/check-ui-config.mjs --path <app> --require
```

Exit: 0 valid or absent · 1 invalid / missing with `--require` · 2 usage · 3 path missing. `--help` lists checks.

## Schema

| Field | Value |
|---|---|
| `app` | Object: non-empty `name` and/or `id` |
| `vibe` / `personality` | At least one non-empty string: aesthetic direction, tone, density |
| `tokens` | Object: palette/surfaces/accent (≥1), `typography`, `radius`, elevation or `light`, `motion` — string or object each |
| `chrome` | Non-empty string or object: existing nav/menu/layout contract. Integrate; never duplicate menus or bolt on modals |
| `avoid` | Non-empty string array: app anti-patterns |
| `overrides` | Optional: `era_floor`, `slop_ceiling` for the critic gates |

Do not restate bars here. Source of truth:

| Topic | Link |
|---|---|
| Branding / design-system lists | [ui-lists](../ui/references/ui-lists.md) |
| Look and motion | [ui-craft](../ui-craft/ui-craft.md) |
| Lovability–usability (intrinsic integration) | [lovability-usability](references/lovability-usability.md) |
| Progressive learning review (mastery, interleave, space, play) | [progressive-learning-review](references/progressive-learning-review.md) |
| Lovability critic | [ui_lovability-critic](../ui/references/ui_lovability-critic.md) · [ui-lovability](../ui-lovability/ui-lovability.md) |
| Era gate | [ui_era-critic](../ui/references/ui_era-critic.md) |
| Anti-slop / cheap-educational | [ui_anti-ai-slop-critic](../ui/references/ui_anti-ai-slop-critic.md) |
| Capture | [ui-capture.mjs](../ui/scripts/ui-capture.mjs) |

## Pre-ship gate

From the app under test:

1. Resolve config (`check-ui-config.mjs --path . --require` when the app owns one). Exit ≠ 0 → fix config first
2. Capture: `development/shared/ui/scripts/ui-capture.mjs <url>... --out <dir>` — mobile + desktop; schemes from config or `--scheme both`
3. Align pixels with `tokens` and `chrome` (no second nav, no bolted-on modal chrome, widgets on the token grid)
4. Run [era](../ui/references/ui_era-critic.md), [anti-ai-slop](../ui/references/ui_anti-ai-slop-critic.md), and [lovability](../ui/references/ui_lovability-critic.md). Block cheap-educational / visual-slop: flat generic primary boxes, clipart/emoji-soup chrome, cluttered wordy banners, robotic defaults, duplicate nav/modals, unaligned widgets. Honor `overrides` when present. Lovability owns the intrinsic-integration gate ([lovability-usability](references/lovability-usability.md))

Callers: [ui-craft](../ui-craft/ui-craft.md), [verify-ui](../../build/verify-ui/verify-ui.md), [ui](../ui/ui.md).
