---
name: intake-vuln
description: Turn an advisory row into an intake signal. Use when an identifier and a package name are set.
argument-hint: "[advisory json]"
---

# Intake vuln

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `id` (or `identifier`) and `package` are non-empty strings. Anything else goes to unparsed.

| Row field | Signal |
| --- | --- |
| `id` / `identifier` | `title` |
| `advisory` / `actual` | `summary`, `payload.actual` |
| `package` | `payload.context` |

`source` is `vuln`. `kind` is `bug`. `tier` is `parse`. `payload.source_id` is the sha256 of the identifier and the package.

`scripts/intake-vuln.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `vuln`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.

Pull feed: `scripts/detect-advisories.mjs` admits the same row shape with `tier` `pull`. Contract: [pull-adapters](../references/pull-adapters.md).
