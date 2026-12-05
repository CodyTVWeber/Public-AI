# Doc format

Audience picks the file format. Current vs historical is a separate axis ([docs-current-or-dated](docs-current-or-dated.md)).

| Audience | Primary reader | File format |
| --- | --- | --- |
| **AI-only plan** | Agents that plan, implement, or review | Markdown `.md` allowed |
| **Human-facing** | A person | Unchanged: the format this repo already uses for people |

## AI-only plan

Counts when every item holds:

- Purpose is the implement/review contract (`write-plan` / `plan` output)
- Path is `docs/plans/` or that repo's same plan convention
- The agent is the audience. A person may skim; they are not the reader the file is for

Does not count: README, glossary, architecture for people, proposals, decks, tickets, emails, chat, `docs/align/` the human confirms, monitor logs a person reads. Those stay human-facing.

## Human-facing

Anything whose primary reader is a person. Keep that repo's existing human format (HTML pages, a hosted doc, a deck, a Markdown README). A repo that bans Markdown for readers keeps that ban here. Do not switch these files to Markdown because AI-only plans may use it.

## Current / Dated

Unchanged ([docs-current-or-dated](docs-current-or-dated.md)):

- Current: present tense; no time-relative words; rewrite in place. Live plans under `docs/plans/` stay Current
- Dated / Historical: `YYYY-MM-DD-*`, `doc-<n>.md`, or a `YYYY-MM-DD` folder; immutable except typos
- A dated AI plan still uses `YYYY-MM-DD-*` and stays immutable

## Enforcement

Agent judgment. No script.
