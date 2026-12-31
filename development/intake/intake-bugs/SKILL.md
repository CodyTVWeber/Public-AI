---
name: intake-bugs
description: Turn a bug-form submission into an intake signal. Use when a form has a title and what actually happened.
argument-hint: "[form json]"
---

# Intake bugs

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `title` and `actual` are non-empty strings. Anything else prints nothing.

| Form field | Signal |
| --- | --- |
| `title` | `title` |
| `actual` | `summary`, `payload.actual` |
| `expected` | `payload.expected` |
| `desired` | `payload.desired` |
| `steps` | `payload.context` |
| `greenfield` | `payload.greenfield` |

`source` is `bug-form`. `kind` is `bug`. `tier` is `parse`. `payload.source_id` is the sha256 of title and actual.

`scripts/intake-bug.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `bug-form`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.

Admits the signal only ([Flow](../../chains/README.md#flow)). Align owns the writeup template and recreate ([bug-repro](../../../shared/bug-repro.md)).
