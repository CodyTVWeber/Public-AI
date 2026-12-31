# request

AI-agnostic skill: clean messy intake into one actionable request before `align`. A request goes by many names (tickets, issues, bugs, tasks, stories). Underneath those names it is the same thing: something needs to change.

Used alone, or when a chain names request. Skipped when a request exists (arg, branch name, or `Request:` line).

Creating a request is an outward-facing write: draft first, explicit human yes, then create. Background and cloud hosts print the draft and stop.

## Install

Symlink or copy this directory into the agent's skills folder. `SKILL.md` points to `request.md`.

## Invoke

- `/request <topic dir>`
- "Create a request from this intake"
- Before align in `/rapir`, `/rapirw`, `/rapirvw`, `/rapirwdm`, and `/rapirvwdm` when no request exists

## Layout

| Path | Holds |
|---|---|
| `request.md` | playbook |
| `references/request_testing-checklist.md` | master testing tree; the draft copies only applicable leaves |
| `scripts/` | `find-request.sh`, `read-signals.mjs`, `draft-request.mjs` (+ `draft-lib.mjs`, `request_testing.mjs`), `detect-tracker.sh`, `board-read.sh` and `board-wip.sh` (WIP check for the pull in `write-plan`), `tests/` |

Run all tests: `repo/run-all.sh` in the repo root.
