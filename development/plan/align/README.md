# align

AI-agnostic skill. Chase answers first ([bias-to-action](../../../shared/bias-to-action.md#ask-only-on-a-real-blocker)); human shapes invention or vague criteria only. Playbook: [align.md](align.md). Writes spec, glossary, alignment brief, and optional architecture notes under `docs/align/<topic>/`, reusing related docs.

[request](../../request/) runs when step 1 of [align.md](align.md) says the request is missing, and writes `Request:` into `alignment.md`. This skill starts from that request.

Used alone, or when a chain names align. [write-plan](../write-plan/) runs `scripts/assess.sh` and runs this skill for large, vague work.

## Install

Symlink or copy this directory into the agent's skills folder. `SKILL.md` points to `align.md`.

## Invoke

- `/align <task or document>`
- "Get aligned on …"
- Offered by `write-plan`; first skill in a chain whose name starts with align

## Layout

| Path | Holds |
|---|---|
| `align.md` | playbook |
| `assets/templates/` | `spec.md`, `adr.md`, `glossary.md`, `alignment.md`, `bug.md` with `{{fill-ins}}` |
| `assets/mock/` | Greenfield shape: `index.html`, `app.css`, `app.js` |
| `scripts/` | `assess.sh`, `find-related-docs.sh`, `new-doc.sh`, `check-bug-writeup.sh`, `check-mock.mjs`, `check-align.sh` (+ `_doc`, `_link`), `tests/` |

Run all tests: `repo/run-all.sh` in the repo root.
