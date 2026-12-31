---
name: intake-perf
description: Turn a metric that crosses a line into an intake signal. Use when a measured value is past a stated baseline.
argument-hint: "[metric json]"
---

# Intake perf

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `name` (or `metric`) is set and the numeric `value` (or `actual`) is strictly greater than the numeric `line` (or `baseline`). Under the line prints nothing. Missing numbers or name go to unparsed.

| Row field | Signal |
| --- | --- |
| `name` / `metric` | `title` |
| `value` / `actual` | `summary`, `payload.actual` |
| `line` / `baseline` | `payload.context` |

`source` is `perf`. `kind` is `bug`. `tier` is `parse`. `payload.source_id` is the sha256 of the name and the line.

`scripts/intake-perf.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `perf`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.
