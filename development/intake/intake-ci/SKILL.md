---
name: intake-ci
description: Turn a failed check into an intake signal. Use when a pipeline conclusion is failure and the check has a name.
argument-hint: "[check json]"
---

# Intake CI

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `conclusion` is `failure` and `name` is a non-empty string. A success, a skip, and a nameless row print nothing.

| Check field | Signal |
| --- | --- |
| `name` | `title` |
| `log_tail` | `summary`, `payload.actual` |

`source` is `ci`. `kind` is `bug`. `tier` is `parse`. `payload.source_id` is the sha256 of the name and the log tail. `payload.greenfield` is false.

`scripts/intake-ci.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `ci`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.

Red-check emit for the health-sweep automation: `scripts/detect-checks.mjs`. Actions check JSONL bridge: `scripts/emit-actions-checks.mjs` (maps `check_name` / `job_name` rows onto detect-checks). Sweep failing rows also append via `repo/ai-health/ai-health_sweep_intake.mjs`. Rules: [cursor-automation](references/cursor-automation.md). Shared: [automations](../../../shared/automations.md).
