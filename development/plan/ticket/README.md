# ticket

AI-agnostic skill: after `align` reaches `Aligned: yes`, create one tracker ticket from `alignment.md` and `spec.md` when none exists. Tracker-agnostic: Jira, GitLab, GitHub, Linear, or a saved draft.

Used alone, after align in `atpir`, `atpirw`, `atpirvw`, `atpirwdm`, and `atpirvwdm`, or as phase A1 of [plan-implement-review-watch](../../chains/plan-implement-review-watch/) when `phases=` includes ticket. Skipped when a ticket exists (arg, branch name, or `Ticket:` line).

Creating a ticket is an outward-facing write: draft first, explicit human yes, then create. Background and cloud hosts print the draft and stop.

## Install

Symlink or copy this directory into the agent's skills folder. `SKILL.md` points to `ticket.md`.

## Invoke

- `/ticket <topic dir>`
- "Create a ticket from the alignment"
- After align in `/atpir`, `/atpirw`, `/atpirvw`, `/atpirwdm`, and `/atpirvwdm` when no ticket exists

## Layout

| Path | Holds |
|---|---|
| `ticket.md` | playbook |
| `scripts/` | `find-ticket.sh`, `draft-ticket.mjs` (+ `draft-lib.mjs`), `detect-tracker.sh`, `board-read.sh` and `board-wip.sh` (WIP check for the pull in `write-plan`), `tests/` |

Run all tests: `repo/run-all.sh` in the repo root.
