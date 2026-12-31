---
name: review-code-quality
description: Review a diff against the clean-code floor and docs rules, using the repo's scripts first. Use when review's stages.sh turns it on, alone for "clean code check", or via /code-review for a strict maintainability pass.
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-code-quality

One stage of [review](../review/review.md). Findings: format per [review](../review/review.md) (severity bug · suggestion · nit, stage id, `file:line`, description, fix). Read-only. Never edit code.

## Check

- Run `repo/setup-repo/assets/scripts/code-quality-check.sh --range <base>..HEAD` (not installed in the repo → this pack's copy) and `lint-docs.sh <base>` where installed. Error → finding. Warning → suggestion. That script owns the floor in [clean-code](../../../shared/clean-code.md) and [easy-to-change](../../../shared/easy-to-change.md)
- Run `shared/check-1k-cross.sh <base>`. Exit 1 → presumptive blocker unless a compelling structural reason holds and the file stays organized
- Run the repo's own lint on every touched file. A warning on a touched line → suggestion, even when the command exits 0
- Run `engineering/dead-code/scripts/dead-code_scan.sh` when that skill is installed. Error → finding. Zero dangling references and zero dead code ([dead-code](../../../shared/dead-code.md))
- AI judges only the gaps the script leaves: a helper or extension with one caller that is public or in another file (belongs private beside its caller), an inline functional chain of 2+ transforming calls (`filter`/`map`/`flatMap`/`distinct`/`sorted`/`any`) inside a larger function, or any shorter chain that needs a comment to read (extract a private function named for what it computes; the name replaces the comment per [ban-comments](../../../shared/ban-comments.md)), a definition above its usage that the script cannot see (constants, helpers in JS tests), a name that lies about its dependency (`fetch*` on a local lookup, `find*` or `get*` on an external call, a Repository that is not a database), one definition per business rule, names that match docs, which extraction is the right boundary ([clean-code](../../../shared/clean-code.md))
- Structural gaps the script cannot see: a reframe that deletes branches, layers, or helpers; ad-hoc conditionals on unrelated paths; thin wrappers or identity abstractions; casts, `any`, or optionality that obscures a boundary; feature logic in a shared path or wrong layer when a canonical helper exists; serialized independent work or non-atomic related updates when a cleaner structure is obvious ([clean-code](../../../shared/clean-code.md), [easy-to-change](../../../shared/easy-to-change.md)). Delete complexity over rearrange it. Same behavior + cleaner structure → the cleaner version
- Depth, seam, and interface the script cannot see: load `codebase-design` when that skill is installed. One reason in two places, a 2-hop walk, a duplicated variant list: load `easy-to-change` ([easy-to-change](../../../shared/easy-to-change.md))
- Docs: current or historical ([docs-current-or-dated](../../../shared/docs-current-or-dated.md)). A current doc whose claim contradicts the code is a finding; a current doc that reads like a changelog is a historical doc in the wrong place
- Tracker task: one Review rN comment per [tracker-comments](../../chains/plan-implement-review/references/tracker-comments.md). No task → no comments

## Not here

Behavior → review-logic.
