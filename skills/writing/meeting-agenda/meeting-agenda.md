---
name: meeting-agenda
description: Build a single-file HTML meeting agenda page for screen-sharing: timeboxed agenda, verified how-it-works diagram, numbered open questions, decision, open floor, next steps. Facts only, light and dark. Use when asked for an agenda, meeting agenda, or to prep for a meeting.
argument-hint: "[meeting topic or path to notes]"
---

# Meeting agenda

Single-file HTML page from [template.html](template.html), shown on a shared screen, never printed. No external assets, no print CSS, no fill-in boxes. Large type (~19px), light and dark by `prefers-color-scheme`.

## Inputs

Ask for what is missing; never invent:
- Title, date, start and end time, time zone, attendees
- Goal: one sentence
- Facts, each marked verified or not
- Questions for the room

## Rules

| # | Rule | How |
|---|---|---|
| 1 | **Facts only** | Unconfirmed item → `Not verified:` chip or dashed diagram edge. No guesses as facts |
| 2 | **Order** | Context → how it works today (diagram) → open questions → decision (optional) → open discussion → next steps |
| 3 | **Diagram first** | Learning meeting: walk the diagram in ~1/3 of the meeting so attendees correct it ([diagram](references/diagram.md)) |
| 4 | **Questions** | Numbered cards: question + one-line why + chip `Open`. Drop questions answered before the meeting. No assignees unless asked |
| 5 | **Pins match** | Every diagram pin `Qn` links to card `qn`; cards number 1..n in order |
| 6 | **Open floor** | Learning meeting: always ~25% of the meeting, after questions and decision, before next steps. Heading plus one framing line; no prompts, no sub-agenda |
| 7 | **Timeboxes** | Agenda rows are contiguous, start at meeting start, sum to the meeting length. Each row links to its section, with an outcome |
| 8 | **Footer** | Says an AI prepared it, and for whom |

## Workflow

1. Gather inputs. Draft the agenda rows and question list; confirm with the user before building
2. Copy `template.html` to `<dir>/index.html`. Output dir is the user's choice; default a local scratch dir (`./agendas/<meeting>/`). Never publish or share without asking
3. Fill every `[bracket]`; delete unused sections (decision is optional) and renumber nav, headings, agenda rows
4. Check, fix, rerun until clean
   - `node scripts/agenda-lint.mjs <page>`: leftover `[tokens]`, timebox gaps or total, broken links, pins without cards, card number, why, chip, missing discussion or AI footer, external assets, print CSS. Exit 0
   - `bash scripts/shot.sh -o <shots-dir> <page>`: `light.png` and `dark.png` full page via headless browser. Read both; fix overflow, clipped diagram text, low contrast
5. Hand off the path and screenshot paths. No commit or publish unless asked
6. Invite text for the calendar: [invite-agenda](../invite-agenda/SKILL.md) derives it from this page

## Don'ts

- Prompts or bullets under open discussion
- Questions without a why; vague questions ("thoughts on X?")
- Owners, dates, or numbers not given by the user
- Paragraphs; one idea per bullet

## Self-check

- [ ] Timeboxes sum to the meeting length; open floor ≈ 25% for a learning meeting
- [ ] Every claim verified or labeled `Not verified:`
- [ ] `agenda-lint.mjs` exits 0; light and dark PNGs read
