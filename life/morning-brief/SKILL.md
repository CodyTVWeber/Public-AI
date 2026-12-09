---
name: morning-brief
description: >
  Printable daily sheet from to-dos, weather, and a calendar.json file.
  Use when asked for a morning brief, rest-day list, or a scheduled one-page plan.
---

# Morning brief

One printable daily sheet. Pack scripts own the run: rest-day filter, ICS writer, hide-recurring, PDF, deploy, and check.

## When to run

- A daily paper plan from open to-dos, weather, and today's calendar
- A rest-day profile that is a config file, not a second program
- An ICS or CalDAV export that should become `calendar.json`
- A pin-and-overlay install of this pack on a Linux user session

## Config keys

Consumer overlay (not this pack) holds identity, coordinates, printer, weekday set, and keyword lists.

| Key | Shape |
|---|---|
| rest-day | `{weekdays:[0-6], allow_areas, allow_tags, override_tags, allow_keywords, deny_keywords}`. Empty allow lists apply no extra filter |
| hide_title_patterns | string list. Empty hides nothing |
| printer | CUPS/`lp` destination |
| coords | weather adapter; missing writes "Weather unavailable: missing coordinates" and still writes a PDF |
| calendar | path to `calendar.json` from `calendar-write.mjs` |

Fictional overlay example: `Your Name`, `City ST`, printer `example-printer`.

## Commands

```text
node calendar-write.mjs --ics FILE --out calendar.json
node brief.mjs --source fixture --no-print --out FILE [--date YYYY-MM-DD] [--rest-day FILE]
./deploy.sh --pin FILE --repo DIR --deploy DIR --config FILE
./check.sh --pin FILE --repo DIR --deploy DIR --config FILE --rest-day FILE
```

`--source fixture` is the test seam. `--source adapter` expects a consumer to-do adapter `{id,text,notes,tags,completed}`. Live adapters and secrets stay out of this pack.

`calendar-write.mjs` reads ICS text only. It sets `recurring: true` when `RRULE` or `RECURRENCE-ID` is present and omits `recurring` otherwise. It does not expand RRULE.

`hide-recurring.mjs` drops a timed event when a pattern matches as a whole word at the end of the title (case-insensitive) and `recurring` is not `false`. All-day events stay. Omitting `--hide` hides nothing. The brief CLI calls this module after it loads `calendar.json`.

Print is CUPS/`lp` from config. Absent printer without `--no-print` exits nonzero. Tests use `--no-print`.

## Deploy and check

`deploy.sh` copies the pin SHA tree into the deploy dir (excludes `local_rules.json`, caches, logs, venv, `node_modules`, engine runtime JSON). It fills `systemd/*.service` and `*.timer` placeholders (`WorkingDirectory`, `ExecStart`, `OnCalendar`) from consumer config and copies them into `${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/` when they differ (backup the previous file). Any unit copy runs `systemctl --user daemon-reload`. It never starts, enables, or restarts a unit. No sudo.

`check.sh` compares the deploy dir and installed units to the pin tree. Missing rest-day JSON or pin, or drift, prints `check: <reason>` on stderr and exits 1. Match prints `OK`.

## Rest-day page

Filtered list, weather, today's calendar. Omit scores, placement tags, overdue badges, and hire-out. US Letter. Overflow onto another page is allowed.

Related: [`weekend-list`](../weekend-list/SKILL.md), [`calendar-facts`](../calendar-facts/SKILL.md).
