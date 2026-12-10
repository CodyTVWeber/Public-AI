---
name: ticket
description: Create a tracker ticket from the align docs when none exists yet, after `Aligned: yes` and before write-plan. Works with Jira, GitLab, GitHub, Linear, or no tracker. Use for "create a ticket", /ticket, or when a chain names ticket.
argument-hint: "[topic dir] [ticket=<key or URL>]"
---

# Ticket

Turn agreed align docs into one tracker ticket, once. Runs after [`align`](../align/align.md) reports `Aligned: yes`, before [`write-plan`](../write-plan/write-plan.md).

## Steps

1. **Exists?** `scripts/find-ticket.sh --dir <topic dir> [--ticket T]`. Exit 0 (`found`) → report `{ticket, source}`, stop. Sources: arg, branch name (`[A-Z]+-[0-9]+` or `#N`), filled `Ticket:` line in `alignment.md`
2. **Draft.** `scripts/draft-ticket.mjs <topic dir> --agent <name> --user <handle>` → `{title, body, labels?}`. Exit 3 → stop, say why (not `Aligned: yes`, or a `(blocking)` question open); back to `align`. `bug.md` present → body includes that writeup
3. **Tracker.** `scripts/detect-tracker.sh` → `{tracker, how}`. Override: env `AI_TRACKER` or `git config ai.tracker`. Wrong or `none` → ask once which
4. **Show and ask.** Print title, labels, body. Ask for an explicit yes. **End the turn**
   - No human this turn (cloud, background host) → print the draft, stop. Never create
   - Edits → redraft from the docs; change docs, not the output
5. **Create** per the table. People in the body: resolved names as real tracker mentions, never plain text ([people](../../../shared/conversation/people.md)). Body keeps the attribution first line. Never hardcode org, project key, or host: take them from the human, repo config, or the CLI's own context. Bug: attach Evidence media (screenshot, video) to the ticket; URLs stay in the writeup table ([bug-repro](../../../shared/bug-repro.md))
6. **Write back.** Add `Ticket: <key or URL>` under `## Status` in `alignment.md`. `write-plan` and `implement` read it for branch names and commit subjects
7. Report the key or URL

## Create paths

| Tracker | Create | Note |
|---|---|---|
| `jira` | Jira MCP create-issue tool, else a Jira CLI | Ask for project key and issue type if not in config |
| `gitlab` | `glab issue create --title T --description B [--label L]` | Run in the repo clone |
| `github` | `gh issue create --title T --body B [--label L]` | Run in the repo clone |
| `linear` | Linear MCP create-issue tool | Ask for team if not in config |
| `none` | Save `<topic dir>/ticket-draft.md`, print it | Nothing posted; `Ticket:` stays `none` |

## Rules

- Creating is an outward-facing write: draft shown, human yes first, every time
- Posted text starts with the attribution line (`--attribution`, env `TICKET_ATTRIBUTION`; default `🤖 _Posted by <agent> (AI) on behalf of @<user>_`)
- Body (description, technical solution) is a deeply nested outline: parent short, children carry the detail, words grow with depth ([outline-hierarchy](../../../shared/outline-hierarchy.md)); no prose paragraphs
- Success criteria are the exception: a flat checklist, one level, 5–9 terse checkboxes to tick off before done; detail lives in the body or linked doc
- Tickets are scope only: never status or progress of the ticket or its items ("Done: first sweep", ticked boxes, "in progress"). Progress lives in the tracker status field and the plan doc ([source-of-truth](../../../shared/source-of-truth.md))
- Link PRs/MRs; never restate their status or ids in the ticket ([source-of-truth](../../../shared/source-of-truth.md))
- One ticket per topic. `Ticket:` already filled → never create a second
- Docs stay uncommitted ([align](../align/align.md)); the ticket body is a copy for the tracker only

## Scripts

Each prints JSON, has `--help`. Exit 0 ok, 1 check failed, 2 usage, 3 precondition.

| Script | Use |
|---|---|
| `scripts/find-ticket.sh [--ticket T] [--branch B] [--dir D]` | `{found, ticket, source}`; exit 1 when none |
| `scripts/draft-ticket.mjs <topic dir> [--attribution T] [--markdown]` | `{title, body, labels?}` from `alignment.md` + `spec.md` + `bug.md` when present |
| `scripts/detect-tracker.sh [--remote URL] [--clis LIST]` | `{tracker: jira\|gitlab\|github\|linear\|none, how}` |
| `scripts/board-read.sh [--tracker T] [--board ID] [--project N --owner O]` | Board as `{tracker, columns[{name, limit, cards}]}` (GitLab, GitHub; Jira and Linear via MCP, exit 3) |
| `scripts/board-wip.sh [BOARD] [--wip NAME] [--ready NAME] [--limit N]` | WIP check for `write-plan`'s pull: exit 0 with `next` card, 1 at the limit, 3 no limit (ask) |

## Related

- [`align`](../align/align.md) hands off here when no ticket exists
- [`write-plan`](../write-plan/write-plan.md) reads `Ticket:` from `alignment.md`
- Runs alone. A chain that names ticket runs this skill and adds no steps
