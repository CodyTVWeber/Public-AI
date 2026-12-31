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
| `actual` | `actual` |
| `expected` | `expected` |
| `desired` | `desired` |
| `steps` | `context` |
| `greenfield` | `greenfield` |

`source` is `bug-form`. `kind` is `bug`. `source_id` is the sha256 of title and actual.

`scripts/intake-bug.mjs [--input FILE]`. No `--input` reads stdin. One object per admitted line.

Intake writes the dated issue from align's [bug.md](../../plan/align/assets/templates/bug.md). Align recreates per [bug-repro](../../../shared/bug-repro.md).
