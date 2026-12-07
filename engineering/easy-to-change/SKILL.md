---
name: easy-to-change
description: One reason to change touches one place. Use when a change is hard, a diff edits several modules for one reason, or the user says easy to change.
argument-hint: "[diff or path]"
---

# Easy to change

The test in [easy-to-change](../../shared/easy-to-change.md). The script decides `train-wreck` and `mutable-global`. This skill judges the rest.

## Check

1. Run `code-quality-check.sh` on the diff when the repo has it. A finding stands. Do not re-judge it
2. Name the reason for the change in one line
3. List the modules that reason edits. Two modules → move the rule so the next edit is one module
4. Judge only the gaps [easy-to-change](../../shared/easy-to-change.md) leaves to this skill. A flag that is two behaviors: [clean-code](../../shared/clean-code.md)

## Done

The next edit for that reason touches one place. When the boundary itself is the question, load `codebase-design`.
