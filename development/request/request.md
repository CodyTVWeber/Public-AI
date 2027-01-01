---
name: request
description: First pipeline stage. Triage messy sources and admitted signals (dedupe, classify, rank), one human yes, then one actionable tracker request before align. A request is also called a ticket, issue, bug, task, or story. Use for "create a request", /request, "triage these", or when a chain names request.
argument-hint: "[topic dir or task] [request=<key or URL>] [triage]"
---

# Request

First stage of the full chain before [`align`](../plan/align/align.md). Owns triage (dedupe, classify, rank), one human approval, and creating the tracker request. Messy sources and admitted signals in; one actionable request out.

A request goes by many names in the wild: tickets, issues, bugs, tasks, stories. Underneath those names it is the same thing: something needs to change, so we are requesting a change.

An existing request is what align starts from. None → this stage creates one. A chain that enters at align runs this skill as its first move.

## Steps

1. **Exists?** `scripts/find-request.sh --dir <topic dir> [--request R]`. Exit 0 → report `{request, source}`, hand to align. Sources: arg, branch (`[A-Z]+-[0-9]+` or `#N`), filled `Request:` in `alignment.md`
2. **Triage when needed.** Messy text, a file, a `monitor` report, or admitted signals → [references/triage.md](references/triage.md). `scripts/read-signals.mjs` reads `.ai/intake/signals.jsonl` (including `discover` and `rfp` signals). One topic with `spec.md` or `brief.md` already ready → skip to step 3
3. **UI scope.** `development/plan/align/scripts/assess.sh` → `ui`. A screen, page, or component in the source counts too. UI touch → body records screens and states (empty, loading, error, success). No UI touch → omit the UI block
4. **Draft.** `scripts/draft-request.mjs <topic dir> --agent <name> --user <handle>` → `{title, body, labels?}`. Walks [request_testing-checklist.md](references/request_testing-checklist.md) and emits `## Testing Strategy` with only the leaves the source supports. Exit 3 → stop, say why (no `spec.md` or `brief.md`, or a `(blocking)` question open). `bug.md` present → body includes that writeup. No spec yet → write scratch `brief.md` from the card or intake, then draft
5. **Tracker.** `scripts/detect-tracker.sh` → `{tracker, how}`. Override: env `AI_TRACKER` or `git config ai.tracker`. Wrong or `none` → ask once which. The tracker is where a request is posted. It does not define what a request is
6. **Show and ask.** Print title, labels, body (and the ranked triage list when step 2 ran). Ask for an explicit yes. **End the turn**
   - No human this turn (cloud, background host) → print the draft, stop. Never create
   - Edits → redraft from the docs; change docs, not the output
   - Triage path: yes also sets `Confirmed by:` on `triage.md`; `scripts/check-triage.sh` exits 0
7. **Create** per the table. People in the body: resolved names as real tracker mentions, never plain text ([people](../../shared/conversation/people.md)). Body keeps the attribution first line. Never hardcode org, project key, or host. Bug: attach Evidence media to the posted request; URLs stay in the writeup table ([bug-repro](../../shared/bug-repro.md))
8. **Write back.** Add `Request: <key or URL>` under `## Status` in `alignment.md` when that file exists. Align, `write-plan`, and `implement` read it
9. Report the key or URL. Next is align, which starts from this request. More confirmed triage cards → repeat from step 3 in rank order

## Testing strategy

Walk the checklist in the background. Render a leaf only when the source has something to check. Omit every other leaf and any parent left empty. Never a `None` line. Unit leaves stay general: domain invariants, boundaries, pure logic. No file paths or function names. Deployed leaves (UI, API, data) are concrete: the external contract is known here.

UI touch → the four UI leaves (flows, visual / UI-grader, accessibility, responsive and dark mode) plus the screens and states from step 3. Align, write-plan, implement, review, verify-change, and monitor inherit that block.

`## Testing Strategy` is the starting test input for every later stage ([change-pipeline](../../shared/change-pipeline.md)). Request depth: [tier-depth](../../shared/tier-depth.md).

## Create paths

| Tracker | Create | Note |
|---|---|---|
| `jira` | Jira MCP create-issue tool, else a Jira CLI | Ask for project key and issue type if not in config |
| `gitlab` | `glab issue create --title T --description B [--label L]` | Run in the repo clone |
| `github` | `gh issue create --title T --body B [--label L]` | Run in the repo clone |
| `linear` | Linear MCP create-issue tool | Ask for team if not in config |
| `none` | Save `<topic dir>/request-draft.md`, print it | Nothing posted; `Request:` stays `none` |

## Rules

- Creating is an outward-facing write: draft shown, human yes first, every time
- Posted text starts with the attribution line (`--attribution`, env `REQUEST_ATTRIBUTION`; default `🤖 _Posted by <agent> (AI) on behalf of @<user>_`)
- Body is a deeply nested outline: parent short, children carry the detail, words grow with depth ([outline-hierarchy](../../shared/outline-hierarchy.md)); no prose paragraphs
- Success criteria are the exception: a flat checklist, one level, 5–9 terse checkboxes; detail lives in the body or linked doc
- A request is scope only: never status or progress ("Done: first sweep", ticked boxes, "in progress"). Progress lives in the tracker status field and the plan doc ([source-of-truth](../../shared/source-of-truth.md))
- Link PRs/MRs; never restate their status or ids ([source-of-truth](../../shared/source-of-truth.md))
- One request per topic. `Request:` already filled → never create a second
- Docs stay uncommitted ([align](../plan/align/align.md)); the posted body is a copy

## Scripts

Each prints JSON, has `--help`. Exit 0 ok, 1 check failed, 2 usage, 3 precondition.

| Script | Use |
|---|---|
| `scripts/find-request.sh [--request R] [--branch B] [--dir D]` | `{found, request, source}`; exit 1 when none |
| `scripts/draft-request.mjs <topic dir> [--attribution T] [--markdown]` | `{title, body, labels?}` from `spec.md` or `brief.md`, plus `alignment.md` and `bug.md` when present |
| `scripts/detect-tracker.sh [--remote URL] [--clis LIST]` | `{tracker: jira\|gitlab\|github\|linear\|none, how}` |
| `scripts/board-read.sh [--tracker T] [--board ID] [--project N --owner O]` | Board as `{tracker, columns[{name, limit, cards}]}` (GitLab, GitHub; Jira and Linear via MCP, exit 3) |
| `scripts/board-wip.sh [BOARD] [--wip NAME] [--ready NAME] [--limit N]` | WIP check for `write-plan`'s pull: exit 0 with `next` card, 1 at the limit, 3 no limit (ask) |
| `scripts/read-signals.mjs [--queue PATH] [--limit N]` | `{path, count, signals[]}` from `.ai/intake/signals.jsonl`; missing file → empty |
| `scripts/check-triage.sh <triage.md>` | Card ids, class, levels, ranks 1..n, duplicates rank `-`, `Confirmed by:`; JSON `{ok, cards, errors[]}`; exit 0, 1, 2 |

## Related

- [references/triage.md](references/triage.md) when sources need ranking before create
- [`align`](../plan/align/align.md) starts from this request and adds human alignment. No request yet → align's first move is this skill
- [`write-plan`](../plan/write-plan/write-plan.md) reads `Request:` and `## Testing Strategy`
- Runs alone. A chain that names request runs this skill and adds no steps
