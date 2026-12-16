# Edit, reduce, add

Edit, reduce, add — in that order.

Before adding, first edit existing code to serve the need, then reduce what is unnecessary. Adding is last resort.

Relentless addition violates DRY ([business-capability-structure](business-capability-structure.md#dry), [source-of-truth](source-of-truth.md)) and easy-to-change ([easy-to-change](easy-to-change.md)). Edit and reduce more often than add. That keeps the leanest, cleanest implementation that still achieves the desired result.

Too far is possible. Goal: the minimal correct solution, not minimalism for its own sake.

Before adding a sentence to a rule file, search that file for a sentence that forbids it. Resolve the clash in the same edit.

## Order

| Step | Do |
|---|---|
| 1 Edit | Change existing code so it serves the need |
| 2 Reduce | Drop what that edit made unused |
| 3 Add | Only when edit and reduce cannot serve the need |

## Not this rule

| Keep | Why |
|---|---|
| A path that still serves the need | Reduce unused, not working code |
| Expand → migrate → contract | Parallel path only when in-place edit cannot; contract is required ([small-mrs](small-mrs.md)) |

## Enforcement

- Agent judgment on every change
- `setup-repo` copies this file into the target `.ai/rules/`
