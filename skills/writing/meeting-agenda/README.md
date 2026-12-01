# meeting-agenda

Single-file HTML agenda page for a screen-shared meeting: timeboxed agenda, how-it-works diagram with question pins, numbered open questions, decision, open floor, next steps. Facts only; light and dark; no external assets.

## Install

### Claude Code

```bash
cp <path-to-this-repo>/skills/writing/meeting-agenda/meeting-agenda.md ~/.claude/commands/meeting-agenda.md
```

### Other agents

```bash
ln -sfn <path-to-this-repo>/skills/writing/meeting-agenda ~/.agents/skills/meeting-agenda
```

## Invoke

- `/meeting-agenda`
- "Make an agenda for ..."
- "Prep me for a meeting about ..."

## Files

| File | Role |
|---|---|
| `meeting-agenda.md` (`SKILL.md` links to it) | Agent instructions |
| `template.html` | Page starter: sticky scroll-spy nav, agenda table, diagram slot, question cards, open floor |
| `references/diagram.md` | Diagram markup: lanes, boundary, legend, pins |
| `scripts/agenda-lint.mjs AGENDA.html` | JSON `[{rule, text}]`; exit 0 clean, 1 findings, 2 usage |
| `scripts/shot.sh [-o DIR] [-s WxH] AGENDA.html` | `light.png` and `dark.png` full page via headless Chrome, Chromium, Edge, or Brave; `CHROME` overrides; prints DIR |
| `scripts/tests/agenda-lint.test.mjs` | Node tests for the linter |

Related: [invite-agenda](../invite-agenda/) turns the page into plain text for a calendar invite.
