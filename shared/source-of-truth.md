# Source of truth

Never copy a fact that has a cheaply queryable source into a doc, plan, PR/MR body, ticket, or comment. Link or query. Copy only intent and decisions that live nowhere else.

A copy goes stale; the source does not. Agents read the source before acting, never a copy.

## Query or link

| Fact | Source | Do |
|---|---|---|
| PR/MR ids, state, approvals | forge | Link the PR/MR; list with `forge_list_open` |
| Stack order and parents | branch target links | `stack-discover.sh`; PR/MR body links the stack, never lists it |
| Counts (slices, files, commits, threads) | the thing counted | Query it; write no number |
| Pipeline and check status | CI | Link the run |
| Ticket fields (status, owner, labels) | tracker | Link the ticket |
| Versions, config values | manifest, config file | Point at the file; no pin in prose |
| Owners | `CODEOWNERS`, tracker | Point at the file |
| Code behavior | the code | [docs-current-or-dated](docs-current-or-dated.md): code before a doc |

## Markdown files

One claim lives in one file. Other `.md` files link; they do not paste. Same test as [easy-to-change](easy-to-change.md): one reason to change → one file. Split when two change reasons share a doc; not for length alone ([density](density.md)).

| Signal | Do |
|---|---|
| Same guidance in two files | Keep the owner; replace the copy with a link |
| One file, two change reasons | Split; each file owns its claim |
| Index, skill, README, AGENTS | Point at the rule or skill; never restate its body |

## Keep a copy

- Intent: why, scope, acceptance, tradeoffs
- Decisions that live nowhere else
- A frozen snapshot (release note, postmortem, benchmark): historical doc, dated, source named, per [docs-current-or-dated](docs-current-or-dated.md)
- No cheap query exists: date the copy and name where it came from

## Plans and slice tables

- Slice tables hold scope and intent only
- No PR/MR ids, counts, or status words (`open`, `merged`, `blocked`, `green`) in a row
- Plan header `**Status:**` (draft, planned, active, …) is the one status field the plan may carry; PR/MR status lives on the forge and the plan links the PR

## Checks

- `shared/lint-docs.sh` flags PR/MR ids beside status words in a plan-doc table row
- Review: any copied status, id, count, or guidance → replace with a link
