---
name: invite-agenda
description: Write a plain-text agenda to paste into a calendar invite body: title, time, goal, timed rows, pointed questions. No markdown, one screen. Use when asked for an invite agenda, calendar-invite text, or a meeting summary to paste into Outlook.
argument-hint: "[path to agenda page or meeting notes]"
---

# Invite agenda

Plain text for an invite body; the in-room screen is the HTML page from [meeting-agenda](../meeting-agenda/SKILL.md). The invite is the summary of that page, never a second source.

## Shape

In order, one screen (≤ 30 lines):
1. Title
2. Date, time range, time zone
3. `Goal:` one line
4. Timed rows: `H:MM  Section (N min): one-line purpose`
5. `Questions:` numbered, one line each
6. `Pre-read:` link, only when the user gives one

## Rules

| # | Rule | How |
|---|---|---|
| 1 | **Plain text** | No markdown, tables, bullets, bold, or HTML. Pastes clean into Outlook. ASCII hyphen in ranges |
| 2 | **Derive, never restate** | Page exists → run the script; edit the page, not the text. No page → build the rows from the user's notes, same shape |
| 3 | **Times add up** | Row minutes sum to the meeting length; each row starts where the last ended |
| 4 | **Order** | Context, diagram walk, questions, decision (optional), open floor, and next steps. Same as the page |
| 5 | **Diagram walk** | Learning meeting: ~1/3 of the time, so attendees correct what we know |
| 6 | **Open floor** | Learning meeting: ~25%, near the end. One row, purpose only; no prompts, no sub-agenda |
| 7 | **Questions** | Pointed, one line, no assignees, none already answered. Drop the why; the page carries it |
| 8 | **Facts only** | Unconfirmed items carry `Not verified:`. Never invent times, links, or names |
| 9 | **Oxford comma** | In every list sentence |

## Workflow

1. Page exists: `node scripts/invite-text.mjs [--link URL] <page.html>`
   - Exit 0 prints the text. Exit 1 lists what to fix on the page (placeholders, timeboxes off, over one screen); fix the page, rerun
2. No page: gather title, date, time, zone, goal, rows, questions; write the text by hand and check rows against rule 3
3. Show the text in the reply for the user to paste. Save a file only if asked; scratch dir by default. Never send or post it
4. Attendees are not listed; the invite already has them

## Don'ts

- Markdown, emoji, or a closing line
- Whys, owners, or dates the user did not give
- Text that disagrees with the page

## Self-check

- [ ] Plain text, ≤ 30 lines
- [ ] Row minutes sum to the meeting length
- [ ] Every question is open and unassigned
