# align

AI-agnostic skill: a recording or files the human points at, then clarifying questions; the request is a ballpark; historical ADRs; architecture delta. Writes spec, glossary, alignment brief, and optional architecture notes under `docs/align/<topic>/`, reusing related docs.

[request](../../request/) runs when step 1 of [align.md](align.md) says the request is missing, and writes `Request:` into `alignment.md`. This skill starts from that request.

Used alone, or when a chain names align. [write-plan](../write-plan/) runs `scripts/assess.sh` and runs this skill for large, vague work.

The first move is a restatement of the work and a question. The turn ends there. Spec, ADR, and glossary wait until the human confirms the work.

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
| `assets/templates/` | `spec.md`, `adr.md`, `glossary.md`, `alignment.md` with `{{fill-ins}}`. `bug` kind uses intake `bug.md` |
| `scripts/` | `assess.sh`, `find-related-docs.sh`, `new-doc.sh`, `check-align.sh`, `tests/` |

Run all tests: `repo/run-all.sh` in the repo root.