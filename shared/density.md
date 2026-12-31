# Density

Fewest tokens that still pick the correct action. Accuracy does not excuse length. Applies to thinking, AI files, replies, and every generated artifact.

## Core

- Lead with the answer; fragments, no filler, hedges, preamble, apology
- Tables and nested outlines > flat bullets > prose. Indentation carries hierarchy; a child drops any word its parent set; words grow with depth ([outline-hierarchy](outline-hierarchy.md))
- One fact once; link instead of repeat; queryable facts (ids, counts, status) stay at the source ([source-of-truth](source-of-truth.md)). Reasoning, evidence, tradeoffs → the plan doc, once
- Cut test: delete a line; if no decision changes, keep it deleted. Shorter words; never pad to a count, never cut real information to hit one
- Imperatives ("Run X", "Never Y"); why only when it changes a decision
- One word when that word is the whole answer
- Never drop `not`, an id, a condition, or a gate. Clarity beats compression
- Result first. Delta only. No filler, recap, or acknowledgement
- Symbols fine (`→ · ≤ ≥ ✓ ✗`); abbreviate only if standard (`PR`, `CI`); never `snap` for snapshot (names, output, prose; `*.snap` files exempt; as a command name it prompts: [avoid-approval-commands](avoid-approval-commands.md)); no ASCII art, banners, emoji
- UI marks (circles, boxes, badges): `go` green (next/good), `warn` orange (caution), `issue` red (problem). Default `go`

## Handoff and report

| When | Fields |
|---|---|
| Handoff | `task \| done_when \| facts \| constraints \| refs \| return` |
| Final report | `status \| delta \| evidence \| ask` (filter `ask`: [bias-to-action](bias-to-action.md#ask-only-on-a-real-blocker)) |

## Thinking (model only)

| Do | Don't |
|---|---|
| Fragments, symbols, one decision per line | Prose, restating the question, narrating a plan |
| Keep a token only when dropping it would change the action | Re-derive a fact already in context |
| Name the file, rule, or command | Quote a block just read |
| One clause of uncertainty, then the check that resolves it | Adjacent ideas, recap, step labels |

- Drop articles, hedges, labels such as First or Next. Stop when the next action is fixed

## AI files (agents, human skims)

Rules, skills, hooks, lint, entry files, prompts, templates: instruction and enforcement.
- Budget: skill body ≤ ~60 lines; rule ≤ ~40; one screen preferred
- Not minified: keep headings, line breaks, real words; readable cold in one pass
- Scripts own the detail (`--help`); the file names the script and when ([muscles-and-skeleton](muscles-and-skeleton.md))
- Tier-fit: write each step for its cheapest tier, `fast` steps end with an exit, label `min-tier` ([pick-model](pick-model.md#writing-ai-files-per-tier))
- Systems over notes: point to the source (list, decision tree, script, doc link) so the AI finds the answer itself. Add a specific value, note, or comment only when no system can lead there
- Steps over defaults: start from the AI's default behavior; add a step only where a cold reader of this one file would take the wrong path. Run the cut test as that reader: a rule another skill already holds still belongs here when this file's readers may never load that skill

## Replies (human reader, slow)

Structure to minimize reading, not only words. Complete result, no restating what code or diff shows.

| Output | Cap |
|---|---|
| Chat reply | ≤ 8 lines, one table. Longer only when asked for detail. How-to / explain: nested outline, numbered steps, no table |
| MR/PR description | ≤ 20 lines: what changed · scope/risk · run order · checklist |
| Commit subject / body | ≤ 72 chars / ≤ 3 lines or none |
| Plan / design doc | Tables; reasoning only where it changes a decision |
| Code comments | Zero: [ban-comments](ban-comments.md). Rename, or put it in `AGENTS.md` or a doc |
| Insight · Learn by Doing · post-contribution | `★ Insight` + bullets, no border box · Context/Task/Guidance bullets · pattern name + why |

- Lead each bullet with the conclusion; bold only the load-bearing phrase, never section headers
- Never: restate a linked doc, ticket, or plan; verification narratives or evidence dumps in an MR; narrate intent or recap finished work unless asked; re-explain a correction beyond one line; closing offers; prose intro
- Brief for updates; thorough for new or complex work = more structure, not more prose. Examples only if the concept fails without one
- End every turn with one state line, first word fixed: `Working:` (who, what, next check) · `Waiting:` (external thing, e.g. pipeline or reviewer, and when you check next) · `Your move:` (the action, with its link; only a stop allowed by [change-pipeline](change-pipeline.md#after-aligned-yes), never a go/no-go or a mid-run review request; never pauses watch ticks or other running phases). Never end a turn with work still running and no state line. `Your move:` with a URL (MR, ticket, draft) → also open it for the human that turn (`open <url>` on macOS, `xdg-open` on Linux; skip when headless)
- Self-check: over cap, or a paragraph an outline or table would carry? Cut it
