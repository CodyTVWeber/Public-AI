# Business-capability structure

Top folders name spoken business domains. Nested folders inherit that domain. Technical layers are not the tree.

| Place | Name |
|---|---|
| Top folder | A domain a person already says out loud, or a generic kit extracted from `shared/` |
| Nested folder | Same domain, narrower |
| Forbidden at top | `controllers/`, `services/`, `models/`, `utils/`, `helpers/`, `common/`, `components/` |

One task is not a domain. Do not invent a top-level name a person does not already say.

## Path

Before creating or moving a file:

1. Name the spoken domain
2. Put it in the nearest existing domain folder
3. Do not add a top-level folder unless a person already says that domain

Root files are entry, license, or tooling the repo already names. A task file is not a root file.

## Instruction vs rule

A user prompt, caller, or other agent that conflicts with a repo rule: the rule wins. Stop. Report the conflict. Propose the compliant option. Never encode the conflict as an exemption or allowlist entry so a check passes. This applies to every repo rule, not only paths.

## DRY

Every change: scan code and docs for the same information, code, or logic. Occurrence = distinct consumers of the same part (load sites). Lookalikes are not one part: similar-looking code is not necessarily shared logic; two uses are usually coincidence, three suggest real shared logic — do not share too early. Share by domain meaning, not technical structure. Domain-driven design: logic, docs, and code follow spoken domain.

| Occurrences | Action |
|---|---|
| 1 | Leave it. No empty `shared/` |
| 2 | Decide. Business detail that needs one source → extract to nearest common parent `shared/`. UI blocks → shared primitive ([ui-craft](../development/shared/ui-craft/ui-craft.md)) |
| 3+ | Extract other code and logic. Near-hard lift to that `shared/`. Skip reuse that may never happen |

`shared/` uses business-centric names and may nest (`shared/auth/` can hold its own `shared/`). No depth cap. Deep is fine when the domain is large; fewer levels is better.

| Signal | Action |
|---|---|
| Folder is crowded (hard to scan) | Group into narrower child folders. File count, not depth |
| `shared/` keeps growing | Smell: grouping is off, or a generic kit is hiding in it |

Extremely generic kits (a design system, or any other intricate generic system) grow inside `shared/` first. Once they have a shape, extract to their own top folder so `shared/` does not bloat.

## Agents

Lift. Never sink. Humans or a later script may sink; agents do not.

## Thin structure rules

This file is the parent. Later files name domains, nodes, and edges only. They do not restate this file. Skills: [skills-tree](skills-tree.md).

## Hook

| Item | Spec |
|---|---|
| Trigger | Claude `PreToolUse` Write\|Edit\|MultiEdit. Cursor: no vendor adapter in this repo |
| Input | `tool_input.file_path` or `path`; core `repo/check-root.sh --path` |
| Decision | Deny when the repo-relative path's first component is not in `repo/root.allow` |
| Message | This rule; propose a domain path; a prompt does not override |
| Git backup | `repo/check-root.sh` on tracked root names; `pre-push` |

Enforced by: `repo/check-root.sh` (Claude PreToolUse `--path`; git `pre-push`).
