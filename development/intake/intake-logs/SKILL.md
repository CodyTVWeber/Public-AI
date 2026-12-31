---
name: intake-logs
description: Turn a matching NDJSON error line into an intake signal. Use when a log stream should enter the intake core. Does not route.
argument-hint: "[log file]"
---

# Intake logs

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a line when `level` equals the pattern `level` and `message` contains the pattern `message` (case-sensitive). Anything else prints nothing.

Default pattern: [pattern.json](pattern.json) (`level` `error`, message contains `unhandled`).

| Log field | Signal |
| --- | --- |
| `service` and `message` | `title` (`service: message` when service is set) |
| `message` | `summary`, `payload.actual` |
| `level` and `service` | `payload.context` |

`source` is `logs`. `kind` is `bug`. `tier` is `parse`. `payload.source_id` is the sha256 of level, message, and service. `payload.greenfield` is false.

`scripts/intake-log.mjs [--config FILE] [--input FILE] [--out DIR] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `logs`). No `--input` reads stdin. With `--out`, also write `signal-<source_id>.json`. Each admitted line appends `.ai/intake/signals.jsonl`.

Window signatures for the fix-from-logs automation: `scripts/detect-window.mjs`. Rules: [cursor-automation](references/cursor-automation.md). Shared: [automations](../../../shared/automations.md). Pull contracts: [pull-adapters](../references/pull-adapters.md).
