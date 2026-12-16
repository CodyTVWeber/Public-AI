---
paths:
  - "**/*.{js,jsx,ts,tsx,mjs,cjs,py,java,kt,kts,go,rs,rb,php,cs,swift,sh,sql}"
---
# Easy to change

Good design is easy to change. One reason to change touches one place. Size, names, and one definition in [clean-code.md](clean-code.md) serve this test. Change order: [edit-reduce-add](edit-reduce-add.md).

**Scope:** added code and every touched or moved line. Same exceptions as clean-code: generated code, type barrels, data tables, migrations, fixtures.

## Self-check

1. Name the reason. A second module for that reason is a miss
2. Ask the neighbor. `order.customer.address.city` and `order.getCustomer().getAddress().getCity()` break when that distant shape changes. The neighbor answers: `order.shipCity()`
3. No shared writable cell. A module binding other code assigns, a `global` or `nonlocal`, a file-level `var`, or a Java `static` field that is not `final` is a second edit site you cannot see. Pass the value, or keep the cell in the one module that owns it
4. A new variant does not grow a second list. One switch, or one module per variant
5. What might change sits behind one seam: vendor, storage, clock, config. Callers of the seam do not name the concrete thing ([codebase-design](../engineering/codebase-design/SKILL.md))
6. Markdown: one claim, one file; others link ([source-of-truth](source-of-truth.md#markdown-files))

## Enforcement

- Write to this floor while editing. `code-quality-check.sh` warns on changed lines, through the same hooks as the clean-code floor (after an edit, at agent stop, at pre-commit). Warnings advise; they do not fail the commit
- `train-wreck`: 3 or more member hops in one expression, outside tests and shell. A hop is `.name`, `.name()`, or the same with `?.`, including a hop after `()` or `[index]`. A call with arguments is not a hop. Two hops stay review judgment. A chain whose last hop is PascalCase, whose earlier hops are single lowercase words, and which has no call, is a namespace and is skipped
- `mutable-global`: a Python `global` or `nonlocal`; a JavaScript `let` or `var` at module scope assigned on another line; a Kotlin or Scala `var` at file scope; a Java `static` field that is not `final`
- Judgment stays with review and the [easy-to-change](../engineering/easy-to-change/SKILL.md) skill: which reason, which second edit site, a 2-hop walk, a duplicated variant list, where the seam goes
- `CC_DISABLE=train-wreck,mutable-global` skips a rule. Fix the code instead
