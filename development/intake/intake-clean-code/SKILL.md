---
name: intake-clean-code
description: Turn a clean-code finding into an intake signal. Use when a path and a finding or rule are set.
argument-hint: "[finding json]"
---

# Intake clean-code

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `path` (or `file`) and one of `finding`, `rule`, or `actual` are non-empty strings. Anything else goes to unparsed.

| Row field | Signal |
| --- | --- |
| `path` / `file` | `title` |
| `finding` / `rule` / `actual` | `summary`, `payload.actual` |
| `rule` | `payload.context` when `finding` or `actual` is the actual |

`source` is `clean-code`. `kind` is `debt`. `tier` is `parse`. `payload.source_id` is the sha256 of the path and the finding.

`scripts/intake-clean-code.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `clean-code`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.
