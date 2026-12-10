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
| `log_tail` | `actual` |

`source` is `ci`. `kind` is `bug`. `source_id` is the sha256 of the name and the log tail. `greenfield` is false.

`scripts/intake-ci.mjs [--input FILE]`. No `--input` reads stdin. One object per admitted line.

Automation rules (health sweep): [cursor-automation](references/cursor-automation.md). Shared: [cursor-automations](../../../shared/cursor-automations.md).
