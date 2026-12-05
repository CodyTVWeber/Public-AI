---
name: review-code-quality
description: Review a diff against the clean-code floor and docs rules, using the repo's scripts first. Use when review's stages.sh turns it on, or alone for "clean code check".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-code-quality

One stage of [review](../review/review.md). Findings: format per [review](../review/review.md) (severity bug · suggestion · nit, stage id, `file:line`, description, fix). Read-only. Never edit code.

## Check

- Run `skills/repo/setup-repo/assets/scripts/code-quality-check.sh --range <base>..HEAD` and `lint-docs.sh <base>` where installed. Error → finding. Warning → suggestion. That script owns file size, function order, length, params, nesting, guard wraps, comments, magic numbers, mutation, long call chains, companion order, Repository over an HTTP client, member walks (`train-wreck`), shared writable cells (`mutable-global`), member walks (`train-wreck`), shared writable cells (`mutable-global`)
- AI judges only the gaps the script leaves: a helper or extension with one caller that is public or in another file (belongs private beside its caller), an inline functional chain of 2+ transforming calls (`filter`/`map`/`flatMap`/`distinct`/`sorted`/`any`) inside a larger function, or any shorter chain that needs a comment to read (extract a private function named for what it computes; the name replaces the comment per [ban-comments](../../../../rules/ban-comments.md)), a definition above its usage that the script cannot see (constants, helpers in JS tests), a name that lies about its dependency (`fetch*` on a local lookup, `find*` or `get*` on an external call, a Repository that is not a database), one definition per business rule, names that match docs, which extraction is the right boundary ([clean-code](../../../../rules/clean-code.md))
- Depth, seam, and interface the script cannot see: load `codebase-design` when that skill is installed. One reason in two places, a 2-hop walk, a duplicated variant list: load `easy-to-change` ([easy-to-change](../../../../rules/easy-to-change.md)). One reason in two places, a 2-hop walk, a duplicated variant list: load `easy-to-change` ([easy-to-change](../../../../rules/easy-to-change.md))
- Docs: current or historical ([docs-current-or-dated](../../../../rules/docs-current-or-dated.md)). A current doc whose claim contradicts the code is a finding; a current doc that reads like a changelog is a historical doc in the wrong place

## Not here

Behavior → review-logic.
