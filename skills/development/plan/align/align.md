---
name: align
description: Work with the human first to agree what work needs doing, then write spec, ADRs, glossary, alignment brief before planning. Use for "align on", /align, a large or vague task, a UI task with a design, or phase A0 of the plan-implement-review chain (apirw).
argument-hint: "<task or path to a document> [topic=<slug>]"
---

# Align

Work with the human first. Agree what work needs doing, in writing, before `write-plan`. Docs only: no code, no branch, no PR.

## Outputs

Per topic dir, default `docs/align/<topic>/`. Working notes only: never committed. `scripts/new-doc.sh` detects repo doc layout (`docs/`, `doc/`, shared `docs/adr/` or `adr/`) and prints `convention`: tell the human which it chose.

| Doc | Kind | Holds |
|---|---|---|
| `alignment.md` | Current | work restated in ≤ 5 lines, agreed, assumptions, open questions, `Aligned: yes\|no`, `Confirmed by:`, `Ticket:` (`none` until [`ticket`](../ticket/ticket.md) fills it) |
| `spec.md` | Current | goal, users, scope, non-goals, numbered acceptance criteria (`AC-1`…), Verification (top-of-pyramid `system` + `api` observables, not unit tests), constraints, design sources, decisions (links to ADRs), open questions marked `(blocking)` or `(non-blocking)`. Glossary terms marked `[[term]]` |
| `adr/YYYY-MM-DD-<slug>.md` | Dated | `Date:`, `Status:` proposed, accepted or superseded, `Supersedes:`, Context, Decision, Alternatives, Consequences. Never edited after accept; a later ADR supersedes it ([docs-current-or-dated](../../../../rules/docs-current-or-dated.md)) |
| `glossary.md` | Current | term, definition, synonyms to avoid, source. Second table: terms the human uses differently than the code |

## Steps

1. **Hear the work.** Restate in ≤ 5 lines: outcome, in, out. `scripts/assess.sh` → size, vagueness, ui in one line
   - Ask: this the work? missing? out of scope? `AskUserQuestion` when available, else numbered list. ≤ 4 questions, one decision each, recommended default + one reason, free text allowed
   - **End the turn.** No docs, no files, no defaults, no continue
   - Host cannot wait (cloud, background, no human this turn) → print restatement + questions, stop. Never `Aligned: yes`
2. **Confirm the work.** Reply updates the restatement. Loop step 1 until the human confirms it. Then `scripts/new-doc.sh alignment <topic>`; fill Task from that restatement. `Aligned: no`
3. **Find related docs.** `scripts/find-related-docs.sh <topic words>`. Read every hit. Link; never copy. Stale or contradicting → stop, ask which holds, end the turn. Superseded ADR stays; write one that supersedes it
4. **Ask remaining gaps.** Same batch rules as step 1. Never ask what a related doc answers; cite it. `ui` true → [figma-fidelity](references/figma-fidelity.md); Design sources table, prefilled from the [ui-lists](../../../experimental/ui/references/ui-lists.md). **End the turn** each round
5. **Write after they answer.** `scripts/new-doc.sh spec|adr|glossary <topic> [--slug S]`, then fill. Every `[[term]]` has a glossary row. One ADR per decision with real alternatives
6. **Read back.** ≤ 10 lines: work, agreed, assumptions, open questions. Ask for explicit yes. **End the turn**
   - Yes → `Aligned: yes`, `Confirmed by:` the role or name they give
   - Else → `Aligned: no`, loop to step 4
7. **Validate and hand off.** `scripts/check-align.sh <topic dir>` exits 0 (includes `check-pyramid.sh` on the spec). Docs never committed. `scripts/find-ticket.sh --dir <topic dir>` exit 1 (no ticket) → hand off to [`ticket`](../ticket/ticket.md), then `write-plan`; exit 0 → `write-plan` with that ticket. `write-plan` folds them into the plan once (goal, users, terms, decisions with rejected alternatives, acceptance criteria, Verification pyramid, open questions). No separate spec, ADR, or glossary file ships. DRY: plan is the only copy

## Rules

- Human names the work. Do not invent it. Label assumptions `Assumption:`; keep out of Agreed until they confirm
- Answering your own questions, filling defaults, or writing spec before the work is confirmed → restart at step 1
- Two docs disagree → stop, ask, end the turn
- `Aligned: yes` needs explicit yes in this conversation, a named Confirmed by, and no open `(blocking)` question
- Current docs describe today; decisions go in ADRs
- Chain stops after this phase until `Aligned: yes`

## Scripts

Each prints JSON, has `--help`. Exit 0 ok, 1 check failed, 2 usage, 3 precondition.

| Script | Use |
|---|---|
| `scripts/assess.sh [--file F \| TEXT…]` | `{size, vagueness, ui, suggest_align, reasons[]}` from fixed heuristics |
| `scripts/find-related-docs.sh <words…> [--root DIR]` | Ranked `{path, kind, score, title, date?}`, ≤ 15 |
| `scripts/new-doc.sh <kind> <topic> [--slug S]` | Scaffold from `assets/templates`; never overwrites |
| `scripts/check-align.sh [DIR]` | Structure, numbering, ADR fields, links, glossary terms, aligned state |

## Related

- [`ticket`](../ticket/ticket.md) creates the tracker ticket after `Aligned: yes` when none exists; writes `Ticket:` into `alignment.md`
- [`write-plan`](../write-plan/write-plan.md) runs this skill when `suggest_align` and reads `spec.md`
- [`plan-implement-review-watch`](../../chains/plan-implement-review-watch/plan-implement-review-watch.md) runs it as phase A0 (`apirw`), then phase A1 `ticket` (`atpirw`)
- [glossary-overloaded-terms](../../../../rules/glossary-overloaded-terms.md) for terms that mean two things
