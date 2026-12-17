---
name: align
description: Short two-way conversation to agree the work, then write spec, ADRs, glossary, alignment brief, and an architecture delta before planning. Use for "align on", /align, a large or vague task, a UI task with a design, or when a chain names align.
argument-hint: "<task, request key or URL, or path to a document> [topic=<slug>]"
---

# Align

Work with the human first. Agree what work needs doing, in writing, before `write-plan`. Scratch docs only: no code, no branch, no PR. `write-plan` commits the architecture delta.

## Outputs

Per topic dir, default `docs/align/<topic>/`. Working notes only: never committed. `scripts/new-doc.sh` detects repo doc layout (`docs/`, `doc/`, shared `docs/adr/` or `adr/`) and prints `convention`: tell the human which it chose.

| Doc | Kind | Holds |
|---|---|---|
| `alignment.md` | Current | work restated in ≤ 5 lines, agreed, assumptions, open questions, `Outcome:` (link to the [`discover`](../discover/discover.md) `bet.md`, never a copy; else `none`), `Aligned: yes\|no`, `Confirmed by:`, `Request:` (the key from [`request`](../../request/request.md); `none` until that skill fills it) |
| `spec.md` | Current | goal, users, scope, non-goals, numbered acceptance criteria (`AC-1`…), Verification (top-of-pyramid `system` + `api` observables, not unit tests), constraints, design sources, decisions (links to ADRs), open questions marked `(blocking)` or `(non-blocking)`. Glossary terms marked `[[term]]` |
| `adr/YYYY-MM-DD-<slug>.md` | Historical | `Date:`, `Status:` proposed, accepted or superseded, `Supersedes:`, Context, Decision, Alternatives, Consequences. Never edited after accept; a later ADR supersedes it ([docs-current-or-dated](../../../shared/docs-current-or-dated.md)) |
| `glossary.md` | Current | term, definition, synonyms to avoid, source. Second table: terms the human uses differently than the code |
| `architecture.md` | Current | agreed facts the code cannot hold, merged into the repo architecture doc by `write-plan`. Omit the file when there are none |
| `bug.md` | Current | bug writeup when the work is a bug ([bug-repro](../../../shared/bug-repro.md)). Template from intake. Omit when the work is not a bug |

## Steps

1. **Intake.** A request or task text is a ballpark, not the scope. Restate outcome, in, out in ≤ 5 lines. `scripts/assess.sh` → size, vagueness, ui in one line
   - Request first. `development/request/scripts/find-request.sh`. Found → that request is the scope, including `## Testing Strategy` and any UI block. Single-agent cloud kickoff that names complete scope → that message is the request; do step 2 before any other read. `Request:` stays `none`. Else missing → [`request`](../../request/request.md), then continue. `Request:` on `alignment.md` is that key
   - Source, one of: a request key or URL (read it via the tracker), a recording ([`process-recording`](../../../writing/process-recording/SKILL.md); transcript is evidence), or files the human points at (read them). None yet → ask which, **end the turn**
   - No outcome named and no `bet.md` → suggest `discover quick` once; never block
   - People named (voice, transcript, request): resolve each against the org directory and chat tool, write the directory name, mention in the request ([people](../../../shared/conversation/people.md)). No hit → `Unverified:`, ask
   - Clarifying questions for what the source leaves unknown. No count cap. One decision each, a default + one reason, free text. `AskUserQuestion` when available. Shortest round that unblocks; further rounds are allowed
   - **End the turn.** No docs, no files, no defaults. Host cannot wait → print restatement + questions, stop. Never `Aligned: yes`
2. **Confirm the work.** Replies update the restatement. Loop until the human confirms. Then `scripts/new-doc.sh alignment <topic>`. A complete cloud kickoff is already confirmed: run that script before opening a linked skill, vendor doc, or install package. `Aligned: no`
3. **Find related docs.** `scripts/find-related-docs.sh <topic words>`. Read each hit file only, plus the current architecture doc; do not follow a hit into a linked skill, vendor doc, or install package. Link; never copy. Conflict → ask which holds, end the turn. Do not ask what a doc answers. Superseded ADR stays; write one that supersedes it
4. **Ask remaining gaps.** Same round rules as step 1. Ask only what no human answer, rule, memory, or stated default settles; settled → `Assumption:` line, move on. Answered stays answered: never re-list or reframe as a new choice. "See X" / "look at X" → read X now and apply; never a question. `ui` true → [ui-design](../ui-design/ui-design.md); its output fills Design sources, prefilled from the [ui-lists](../../shared/ui/references/ui-lists.md). **End the turn** each round
5. **Write after they answer.** `scripts/new-doc.sh spec|adr|glossary|architecture|bug <topic> [--slug S]`, then fill. Every `[[term]]` has a glossary row. One ADR per real alternative set. An ADR with an open choice → run [`propose`](../propose/propose.md) first ([options-weighing](../../../shared/options-weighing.md)); the ADR records the human's pick, never the AI's. `architecture` only for a fact code cannot hold. Bug (issue `kind` bug, triage class bug) → `bug`; fill and recreate per [bug-repro](../../../shared/bug-repro.md). `scripts/check-bug-writeup.sh` exits 0 on that file
6. **Read back.** ≤ 10 lines. Ask for explicit yes. **End the turn.** Yes → `Aligned: yes` and `Confirmed by:`. Else `Aligned: no`, loop to step 4
7. **Validate and hand off.** `scripts/check-align.sh <topic dir>` exits 0. Scratch stays uncommitted. Hand off to `write-plan` with the request from step 1. Spec **Verification** starts from the request `## Testing Strategy`. UI screens and states on the request feed Design sources. It folds scratch into the plan once and commits the architecture delta. Next session asks only what architecture does not answer

## Rules

- Names heard are unverified until resolved: never record a speech-to-text spelling as a person ([people](../../../shared/conversation/people.md))
- Human names the work; never invent it. Label assumptions `Assumption:`, outside Agreed until confirmed. Answering own questions, filling defaults, or writing spec before the work is confirmed → restart at step 1
- Two docs disagree → stop, ask, end the turn. Human answer vs a doc → one line under open questions in `alignment.md`; human's answer wins, no question
- Implementation mechanics that follow from a decision (how, not what) belong in the plan, not align questions
- `Aligned: yes` needs explicit yes in this conversation, a named Confirmed by, and no open `(blocking)` question. Chain stops after this phase until then
- Single-agent cloud run whose kickoff names complete scope: that message is the request. `Confirmed by:` its author. Gaps remain → Host cannot wait still prints questions, stops, never `Aligned: yes`
- Current docs describe today; decisions go in historical ADRs
- Keep each round short. Back-and-forth continues until the human confirms. A fixed questionnaire is not the conversation

## Scripts

Each prints JSON, has `--help`. Exit 0 ok, 1 check failed, 2 usage, 3 precondition.

| Script | Use |
|---|---|
| `scripts/assess.sh [--file F \| TEXT…]` | `{size, vagueness, ui, suggest_align, reasons[]}` from fixed heuristics |
| `scripts/find-related-docs.sh <words…> [--root DIR]` | Ranked `{path, kind, score, title, date?}`, ≤ 15 |
| `scripts/new-doc.sh <kind> <topic> [--slug S]` | Scaffold from `assets/templates` (`bug` from intake); never overwrites |
| `scripts/check-align.sh [DIR]` | Structure, numbering, ADR fields, links, glossary terms, aligned state; `bug.md` via `check-bug-writeup.sh` |

## Related

- [`request`](../../request/request.md) runs before this skill only when step 1 says the request is missing; it writes `Request:` into `alignment.md`
- [`write-plan`](../write-plan/write-plan.md) runs this skill when `suggest_align` and reads `spec.md`
- Runs alone. A chain that names align runs this skill and adds no steps. [`write-plan`](../write-plan/write-plan.md) runs this skill when `suggest_align` is true