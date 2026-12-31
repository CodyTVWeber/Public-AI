---
name: intake-deps
description: Turn an outdated package row into an intake signal. Use when a package name and a wanted or current version are set.
argument-hint: "[deps json]"
---

# Intake deps

Sub-intake of [intake](../SKILL.md). Does not route.

Admit a JSON object when `package` (or `name`) and one of `wanted`, `actual`, or `current` are non-empty strings. Anything else goes to unparsed.

| Row field | Signal |
| --- | --- |
| `package` / `name` | `title` |
| `wanted` / `actual` / `current` | `summary`, `payload.actual` |
| `current` | `payload.context` when `wanted` or `actual` is the actual |

`source` is `deps`. `kind` is `chore`. `tier` is `parse`. `payload.source_id` is the sha256 of the package and the actual.

`scripts/intake-deps.mjs [--input FILE] [--root DIR]` calls the shared parser (`scripts/lib/parse.mjs`, source `deps`). No `--input` reads stdin. One object per admitted line. Each admitted line appends `.ai/intake/signals.jsonl`.

Pull feed: `scripts/detect-outdated.mjs` admits the same row shape with `tier` `pull`. Contract: [pull-adapters](../references/pull-adapters.md).
