---
name: clean-code
description: Scan one area for clean-code misses (repeated facts, hard-to-change code, dead files), fix the provable ones, report the rest. Use when the clean-code Cursor Automation runs, or for "clean up this area".
---

# Clean code

Floor rules: [clean-code](../../shared/clean-code.md), [dead-code](../../shared/dead-code.md). Automation rules: [cursor-automation](references/cursor-automation.md). Shared workers, ladder shape, PR storage, notify: [automations](../../shared/automations.md). Area audit: [dead-code](../dead-code/SKILL.md). Coverage gate before any simplify or reduce: [Coverage before simplify](../../shared/tests.md#coverage-before-simplify).

One area per run. Provable fixes ship; judgment fixes open for Cody.

## Before any simplify edit

1. Name the target files (hotspot, repeated block, oversized function)
2. Run `shared/check-coverage.mjs <paths...> --json` (threshold default 80)
3. Exit 1 → read the gap report and prompt block; write colocated tests that pin intended behavior (call sites, docs, skill usage); rerun. At most 3 tries; then stop and report remaining gaps
4. Exit 0 → simplify; rerun the same tests; keep assertion count
