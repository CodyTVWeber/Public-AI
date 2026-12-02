# align

AI-agnostic skill: a recording or files the human points at, then clarifying questions; the ticket is a ballpark; historical ADRs; architecture delta. Writes spec, glossary, alignment brief, and optional architecture notes under `docs/align/<topic>/`, reusing related docs.

After `Aligned: yes`, [ticket](../ticket/) files a tracker ticket when none exists and writes `Ticket:` into `alignment.md`.

Used alone or as phase A0 of [plan-implement-review-watch](../../chains/plan-implement-review-watch/) (`/apirw`, or `phases=align,plan,…`). [write-plan](../write-plan/) runs `scripts/assess.sh` and runs this skill for large, vague work.

The first move is a restatement of the work and a question. The turn ends there. Spec, ADR, and glossary wait until the human confirms the work.

## Install

Symlink or copy this directory into the agent's skills folder. `SKILL.md` points to `align.md`.

## Invoke

- `/align <task or document>`
- "Get aligned on …"
- Offered by `write-plan`; first phase in `/apirw`

## Layout

| Path | Holds |
|---|---|
| `align.md` | playbook |
| `assets/templates/` | `spec.md`, `adr.md`, `glossary.md`, `alignment.md` with `{{fill-ins}}` |
| `references/figma-fidelity.md` | design frame check and authority levels |
| `scripts/` | `assess.sh`, `find-related-docs.sh`, `new-doc.sh`, `check-align.sh`, `tests/` |

Run all tests: `scripts/tests/run-all.sh` in the repo root.