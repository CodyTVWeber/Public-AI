# invite-agenda

Plain-text agenda for a calendar invite body, derived from a [meeting-agenda](../meeting-agenda/) page. No markdown; one screen.

## Install

### Claude Code

```bash
cp <path-to-this-repo>/skills/writing/invite-agenda/invite-agenda.md ~/.claude/commands/invite-agenda.md
```

### Other agents

```bash
ln -sfn <path-to-this-repo>/skills/writing/invite-agenda ~/.agents/skills/invite-agenda
```

## Invoke

- `/invite-agenda`
- "Agenda text for the invite"
- "Summarize the agenda page for Outlook"

## Files

| File | Role |
|---|---|
| `invite-agenda.md` (`SKILL.md` links to it) | Agent instructions |
| `scripts/invite-text.mjs [--link URL] AGENDA.html` | Plain text on stdout; exit 0 ok, 1 page not ready (problems on stderr), 2 usage |
| `scripts/tests/invite-text.test.mjs` | Node tests |
