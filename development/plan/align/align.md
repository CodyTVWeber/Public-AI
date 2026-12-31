---
name: align
description: Agree the work in writing before write-plan. Chase answers first; ask the human only to shape invention or vague criteria. Then write spec, ADRs, glossary, alignment brief, and an architecture delta. Use for "align on", /align, a large or vague task, a UI task with a design, or when a chain names align.
argument-hint: "<task, request key or URL, or path to a document> [topic=<slug>]"
---

# Align

Chase answers first. Look up repo files, docs, code, git history, tracker, memory, and stated defaults before any human ask. Human shapes invention and vague criteria only; never fetch answers for the human. Agree the work in writing before `write-plan`. Scratch docs only: no code, no branch, no PR. `write-plan` commits the architecture delta.

## Outputs

Per topic dir, default `docs/align/<topic>/`. Working notes only: never committed. `scripts/new-doc.sh` detects repo doc layout (`docs/`, `doc/`, shared `docs/adr/` or `adr/`) and prints `convention`: tell the human which it chose.

| Doc | Kind | Holds |
|---|---|---|
| `alignment.md` | Current | work restated in ≤ 5 lines, agreed, assumptions, open questions, `Outcome:` (link to the [`discover`](../discover/discover.md) `bet.md`, never a copy; else `none`), `Aligned: yes\|no`, `Confirmed by:`, `Request:` (the key from [`request`](../../request/request.md); `none` until that skill fills it) |
| `spec.md` | Current | goal, users, scope, non-goals, numbered acceptance criteria (`AC-1`…), Verification (top-of-pyramid `system` + `api` observables, not unit tests), constraints, design sources, decisions (links to ADRs), open questions marked `(blocking)` or `(non-blocking)`. Glossary terms marked `[[term]]` |
| `adr/YYYY-MM-DD-<slug>.md` | Historical | `Date:`, `Status:` proposed, accepted or superseded, `Supersedes:`, Context, Decision, Alternatives, Consequences. Never edited after accept; a later ADR supersedes it ([docs-current-or-dated](../../../shared/docs-current-or-dated.md)) |
| `glossary.md` | Current | term, definition, synonyms to avoid, source. Second table: terms the human uses differently than the code |
| `architecture.md` | Current | agreed facts the code cannot hold, merged into the repo architecture doc by `write-plan`. Omit the file when there are none |
| `bug.md` | Current | bug writeup when the work is a bug ([bug-repro](../../../shared/bug-repro.md)). Template `assets/templates/bug.md`. Omit when the work is not a bug |

## Steps

1. **Intake.** A request or task text is a ballpark, not the scope. Restate outcome, in, out in ≤ 5 lines. `scripts/assess.sh` → size, vagueness, ui in one line
   - Request first. `development/request/scripts/find-request.sh`. Found → that request is the scope, including `## Testing Strategy` and any UI block. Single-agent cloud kickoff that names complete scope → that message is the request; do step 2 before any other read. `Request:` stays `none`. Else missing → [`request`](../../request/request.md), then continue. `Request:` on `alignment.md` is that key
   - Source: chase request key or URL (tracker), recording ([`process-recording`](../../../writing/process-recording/SKILL.md); transcript is evidence), pointed files, then repo files, docs, code, git history, tracker, memory, stated defaults. None after chase → ask which, **end the turn**
   - No outcome named and no `bet.md` → suggest `discover quick` once; never block
   - People named (voice, transcript, request): resolve each against the org directory and chat tool, write the directory name, mention in the request ([people](../../../shared/conversation/people.md)). No hit → `Unverified:`, ask
   - Bug or any work with a traceable cause → chase; ask the human nothing; continue
   - Clarifying questions only for invention or vague criteria lookups cannot settle. No count cap. One decision each, a default + one reason, free text. `AskUserQuestion` when available. Never ask what a lookup answers. Shortest round that unblocks
   - Human decision still open → **End the turn.** No docs, no files, no defaults. Host cannot wait → print restatement + questions, stop. Never `Aligned: yes`. Else continue
2. **Confirm the work.** Invention or vague criteria → replies update the restatement; loop until the human confirms shape. Bug or fully settled from lookups/kickoff → no confirm loop. Then `scripts/new-doc.sh alignment <topic>`. A complete cloud kickoff is already confirmed: run that script before opening a linked skill, vendor doc, or install package. `Aligned: no`
3. **Find related docs.** `scripts/find-related-docs.sh <topic words>`. Read each hit file only, plus the current architecture doc; do not follow a hit into a linked skill, vendor doc, or install package. Link; never copy. Conflict → chase which holds (dates, supersession, code); still unresolved → ask which holds, end the turn. Do not ask what a doc answers. Superseded ADR stays; write one that supersedes it
4. **Ask remaining gaps.** Chase first: repo, docs, code, git, tracker, memory, stated defaults. Ask only invention or vague criteria no lookup settles; settled → `Assumption:` line, move on. Bug or traceable cause → ask nothing. Answered stays answered: never re-list or reframe as another choice. "See X" / "look at X" → read X now and apply; never a question. `ui` true → [ui-design](../ui-design/ui-design.md); its output fills Design sources, prefilled from the [ui-lists](../../shared/ui/references/ui-lists.md). Human decision still open → **End the turn**. Else continue
5. **Write after they answer.** Gaps settled (human reply or lookup). `scripts/new-doc.sh spec|adr|glossary|architecture|bug <topic> [--slug S]`, then fill. Every `[[term]]` has a glossary row. One ADR per real alternative set. An ADR with an open choice → run [`propose`](../propose/propose.md) first ([options-weighing](../../../shared/options-weighing.md)); the ADR records the human's pick, never the AI's. `architecture` only for a fact code cannot hold. Bug (issue `kind` bug, triage class bug) → `bug`; fill and recreate per [bug-repro](../../../shared/bug-repro.md). Sibling `repro.sh` or `repro.md`. UI screenshot or video: tracker attachment, else hold for the plan PR. `scripts/check-bug-writeup.sh` exits 0; `--ready` before plan. Greenfield (`kind` feature, or `greenfield: yes`): write `index.html`, `app.css`, and `app.js` under the topic dir (start from `assets/mock/`). One surface, the area named in the title. No `<style` block. No second copy of a rule or function. `scripts/check-mock.mjs` exits 0
6. **Read back.** ≤ 10 lines. Repo rule or invention/vague criteria that needs a human decision → ask for explicit yes; **End the turn.** Yes → `Aligned: yes` and `Confirmed by:`. Bug or fully settled kickoff/lookups → `Aligned: yes` and `Confirmed by:` kickoff author or named owner; no ask. Else `Aligned: no`, loop to step 4
7. **Validate and hand off.** `scripts/check-align.sh <topic dir>` exits 0. Scratch stays uncommitted. Hand off to `write-plan` with the request from step 1. Spec **Verification** starts from the request `## Testing Strategy`. UI screens and states on the request feed Design sources. It folds scratch into the plan once and commits the architecture delta. Next session asks only what architecture does not answer

## Rules

- Names heard are unverified until resolved: never record a speech-to-text spelling as a person ([people](../../../shared/conversation/people.md))
- Human names the work when it is invention; never invent scope. Lookups settle facts; never ask the human to fetch. Label assumptions `Assumption:`, outside Agreed until confirmed. Filling invented scope or writing spec before the work is confirmed → restart at step 1
- Two docs disagree → chase which holds. Still unresolved → stop, ask, end the turn. Human answer vs a doc → one line under open questions in `alignment.md`; human's answer wins, no question
- Implementation mechanics that follow from a decision (how, not what) belong in the plan, not align questions
- `Aligned: yes` needs a named Confirmed by, no open `(blocking)` question, and either explicit yes in this conversation (when a human decision remains) or a complete kickoff / settled bug with that author as Confirmed by. Chain stops after this phase until then
- Single-agent cloud run whose kickoff names complete scope: that message is the request. `Confirmed by:` its author. Gaps that need a human decision remain → Host cannot wait still prints questions, stops, never `Aligned: yes`
- Current docs describe today; decisions go in historical ADRs
- Keep each round short. Ask only when a lookup cannot settle. A fixed questionnaire is not the conversation

## Scripts

Each prints JSON, has `--help`. Exit 0 ok, 1 check failed, 2 usage, 3 precondition.

| Script | Use |
|---|---|
| `scripts/assess.sh [--file F \| TEXT…]` | `{size, vagueness, ui, suggest_align, reasons[]}` from fixed heuristics |
| `scripts/find-related-docs.sh <words…> [--root DIR]` | Ranked `{path, kind, score, title, date?}`, ≤ 15 |
| `scripts/new-doc.sh <kind> <topic> [--slug S]` | Scaffold from `assets/templates` (includes `bug`); never overwrites |
| `scripts/check-bug-writeup.sh FILE [--ready]` | Writeup headings, Evidence, Recreate; `--ready` before plan |
| `scripts/check-mock.mjs DIR` | Three files, external css and js, 80-line cap |
| `scripts/check-align.sh [DIR]` | Structure, numbering, ADR fields, links, glossary terms, aligned state; `bug.md` via `check-bug-writeup.sh` |

## Related

- [`request`](../../request/request.md) runs before this skill only when step 1 says the request is missing; it writes `Request:` into `alignment.md`
- [`write-plan`](../write-plan/write-plan.md) runs this skill when `suggest_align` and reads `spec.md`
- Runs alone. A chain that names align runs this skill and adds no steps. [`write-plan`](../write-plan/write-plan.md) runs this skill when `suggest_align` is true
