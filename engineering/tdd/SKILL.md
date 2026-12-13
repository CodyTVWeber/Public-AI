---
name: tdd
description: Test-first behavior changes. A failing test first, one slice at a time, at seams the plan names. Use for TDD, red-green, test first, or when implement names this skill.
argument-hint: "[plan path or behavior]"
---

# Test first

Tests live at a [seam](../codebase-design/SKILL.md).

## Before the loop

1. Read the request `## Testing Strategy`, then the plan's acceptance criteria. That list is the start. Unit leaves name invariants and boundaries, not a file or function, until a seam exists
2. List the seams. Each line: boundary, what a failing test catches, what it misses
3. Plan names seams → use those. Plan is silent → ask once, then use the public boundary the plan describes
4. Numbered sidecar ([strict-requirements](../../shared/strict-requirements.md)): one failing test per id (id in the name) before product code

## Loop

One slice: one failing test, the least code that passes, repeat.

| Rule | Do |
| --- | --- |
| Red first | The test fails for the reason the slice claims |
| One slice | No second passing test until this one passes. Sidecar: all mapped tests exist (red) first |
| Independent expected value | A literal, a worked example, or the spec. Not a copy of the implementation |
| Public only | Call the seam. Do not assert a private function |
| No test-only production code | [dead-code](../../shared/dead-code.md) |

Name the test per [test-names](../../shared/test-names.md): group = the seam, case = the slice.

Shape, coverage, and cost: [tests](../../shared/tests.md). Slow suite: [speed-up](../speed-up/references/tests.md).

A rename that breaks a seam test means the test was on the wrong boundary.

## Where tests go

This pack: Bash under `repo/run-all.sh` scope or `**/scripts/tests/`. JavaScript tests: [scripting-languages](../../shared/scripting-languages.md). The host repo's runner wins when one exists.

Load [codebase-design](../codebase-design/SKILL.md) when the seam itself is the question.
