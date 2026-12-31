# Edit, reduce, add

Before adding, first edit existing code to serve the need, then reduce what is unnecessary. Adding is last resort. Relentless addition violates DRY ([business-capability-structure](business-capability-structure.md#dry), [source-of-truth](source-of-truth.md)) and easy-to-change ([easy-to-change](easy-to-change.md)), so edit and reduce more often than add. Too far is possible: the goal is the minimal correct solution, not minimalism itself.

Order: 1 Edit existing code so it serves the need; 2 Reduce what that edit made unused; 3 Add only when edit and reduce cannot serve the need. Reducing or simplifying production code: [Coverage before simplify](tests.md#coverage-before-simplify) before the cut.

Not this rule: a path that still serves the need (reduce unused, not working code); expand → migrate → contract (a parallel path only when an in-place edit cannot; contract is required, [graceful-change](graceful-change.md)).

Before adding a sentence to a rule file, search that file for a sentence that forbids it. Resolve the clash in the same edit.

## Fold findings

A fold, "add findings", or "update the doc/model" step into a doc, knowledge model, or plan is edit and reduce first. Its brief carries these four lines.

| Line | Do |
|---|---|
| Reduce first | Merge, shorten, or delete before appending. Net words ≤ 0 unless the report states the reason |
| Generalize | A shape seen in 2+ places becomes one rule or entity; the cases are refs |
| Resolve | A clarified gap or answered question is deleted; its answer is one fact on its owner ([docs-current-or-dated](docs-current-or-dated.md#current-docs)) |
| Refs | Evidence is a link or `file:line`, never prose or a pasted report |

- Before the fold: `growth-check.sh snapshot <file> <path>...`. After: `growth-check.sh check <file> <path>... [--allow N]`
- Lead rejects the fold on exit 1 until the report names why the growth is needed, or a compress pass cuts it back
- A fold never copies a resolver report whole. Extract the delta against what the doc already says
- Rounds: commit green work after each, before any restore or checkout. Disjoint docs or model files → one parallel worker each ([delegate-work](delegate-work.md)), not serial rounds
- Tests assert structure and refs (ids resolve, kinds, cardinality), never prose or word counts; budgets live in [budget](knowledge/budget.mjs). A cut that breaks a prose or count assertion → fix the test in the same round

## Verify the fold

A lossy fold (reduce, compress, merge) is verified before it lands ([pick-model](pick-model.md#verify-up)).

| Step | Who | Do |
|---|---|---|
| Slice verdicts | Parallel `standard` verifiers, one per disjoint slice | Every before-state fact gets KEPT, MOVED, GENERALIZED, DROPPED-OK, DROPPED-LOSS, or DISTORTED |
| Adjudicate | One `smart` agent per report, parallel | Re-check every DROPPED-LOSS and DISTORTED, plus a sample of KEPT and DROPPED-OK; settle disagreements; re-verify each `fast`-sourced fact against its source |
| Restore | Lead | Fold back only confirmed restores |

- Facts carry optional `by` and `verifiedBy` tiers; [provenance](knowledge/provenance.mjs) fails a `fast` fact with no higher-tier `verifiedBy`

Enforcement: agent judgment on every change; `growth-check.sh` decides net word growth of a doc or model tree ([deterministic-checks](deterministic-checks.md)); `setup-repo` copies this file into the target `.ai/rules/`.
