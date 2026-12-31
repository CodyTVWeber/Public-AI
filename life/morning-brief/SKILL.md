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

## Config schema

`config-resolve.mjs` is the only mapper. `brief.mjs`, `print.mjs`, `weather.mjs`, and `todos.mjs` read the resolved object. Flat keys and nested `identity.*` keys are aliases of that object. When both a flat key and an identity alias are set, the flat key wins. `identity` as a string is a display name and is not walked for nested keys.

Resolved object:

| Field | Shape |
|---|---|
| printer | CUPS/`lp` destination string; empty when missing |
| lp_options | string list; each item is one `lp -o` value. Empty keeps `-d <printer>` only |
| coords | `{lat, lon}` numbers, or `null` when missing or not finite |
| todos_adapter | filesystem path to the to-do adapter; empty when missing |

Input keys that fill those fields (first non-empty list or name wins):

| Resolved | Flat | Nested identity |
|---|---|---|
| printer | `printer` string, or `printer.name` when `printer` is an object | `identity.printer` string, or `identity.printer.name` |
| lp_options | `print.options`, `lp_options`, `printer.lp_options` | `identity.printer.lp_options` |
| coords | `coords.lat` and `coords.lon` | `identity.wx_lat` and `identity.wx_lon` |
| todos_adapter | `todos.adapter`, `adapter` | `identity.todos_adapter` |

Other overlay keys:

| Key | Shape |
|---|---|
| rest-day | `{weekdays:[0-6], allow_areas, allow_tags, override_tags, allow_keywords, deny_keywords, exclude_tags}`. Empty allow lists apply no extra filter. `exclude_tags` drops matching items when the profile weekday applies, including when allow lists are empty |
| hide_title_patterns | string list. Empty hides nothing |
| calendar | path to `calendar.json` from `calendar-write.mjs` |

Missing coords writes "Weather unavailable: missing coordinates" and still writes a PDF.

Fictional overlay: `Your Name`, `City ST`, printer `example-printer`, coords `0, 0`. Nested form:

```json
{
  "identity": {
    "printer": "example-printer",
    "wx_lat": 0,
    "wx_lon": 0
  },
  "print": { "options": ["sides=two-sided-long-edge", "fit-to-page"] }
}
```

Flat form: [`examples/config.json`](examples/config.json).

## To-do adapter

`--source adapter` loads a consumer ESM module through `import()`. Live adapters and secrets stay out of this pack. Example module: [`fixtures/todos-adapter.mjs`](fixtures/todos-adapter.mjs).

Path, first non-empty wins:

1. `--adapter FILE` (filesystem path, resolved from the process cwd)
2. resolved `todos_adapter` (`todos.adapter`, `adapter`, or `identity.todos_adapter`)

Missing path: stderr `todos: missing adapter path`, exit 1.

| Piece | Contract |
|---|---|
| Format | ESM (`.mjs` or any path `import()` can load as a file URL) |
| Export | `listOpenTodos` |
| Signature | `listOpenTodos(ctx) → Todo[] \| Promise<Todo[]>` |
| `ctx` | `{ config, date }`. `config` is the consumer JSON object (empty object when omitted). `date` is the CLI `--date` (`YYYY-MM-DD`) or omitted |
| `Todo` | `{ id, text, notes, tags, completed, area?, suggested_time?, due?, due_time?, score?, day?, day_tag?, hire_out?, held? }`. `tags` is a string list. `notes` is a string. `completed` is a boolean. `area` is an optional rest-day matcher. `suggested_time` is `morning`, `midday`, `afternoon`, `evening`, or `anytime`. The brief fills it (see Suggested time). Styled-only fields: `score` finite number, `day` `YYYY-MM-DD`, `day_tag` chip text, `hire_out` `{cost?, note?, detail?}` strings, `held` `true` or a reason string. The pack does not map consumer fields onto these; the adapter does |

The pack does not drop `completed: true` items; the adapter returns the list the rest-day filter sees.

### Suggested time

`brief.mjs` sets `todos[].suggested_time` after rest-day. Values: `morning`, `midday`, `afternoon`, `evening`, `anytime`. First match wins:

| Source | Rule |
|---|---|
| `suggested_time` | Value is one of the five, case-insensitive |
| `due` or `due_time` | Clock hour from ISO `T HH:MM` or `H:MM` with optional AM/PM. 05–10 morning, 11–13 midday, 14–16 afternoon, 17–21 evening. Date-only and other hours skip |
| `tags` | A tag equals one of the five, case-insensitive |
| default | `anytime` |

Plain renderer prints `- <suggested_time> <text>`. Styled renderer prints a chip with the same value on each suggested item.

Error behavior (CLI stderr, exit 1; inner messages and stacks stay off stderr):

| Case | Message |
|---|---|
| Path missing | `todos: missing adapter path` |
| `import()` fails | `todos: adapter failed to load` |
| `listOpenTodos` is not a function | `todos: adapter must export listOpenTodos` |
| Adapter throws | `todos: adapter failed` |
| Return value is not an array | `todos: adapter must return an array` |

## Commands

```text
node calendar-write.mjs --ics FILE --out calendar.json
node brief.mjs --source fixture --no-print --out FILE [--date YYYY-MM-DD] [--rest-day FILE]
node brief.mjs --source adapter --adapter FILE --no-print --out FILE [--date YYYY-MM-DD]
node brief.mjs --source adapter --config FILE --no-print --out FILE
node brief.mjs --renderer styled --model FILE --no-print --out FILE
node morning-brief_queue-cli.mjs --in FILE --config FILE --out FILE [--date YYYY-MM-DD] [--png] [--json]
./deploy.sh --pin FILE --repo DIR --deploy DIR --config FILE
./check.sh --pin FILE --repo DIR --deploy DIR --config FILE --rest-day FILE
```

`--source fixture` is the test seam. `--source adapter` uses the contract above.

`--renderer plain` (default) draws Helvetica lines in `pdf.mjs`. `--renderer styled` draws the reportlab layout in `vendor/styled-pdf` through `styled.mjs`. `--model FILE` skips fetch and renders that JSON. When `--renderer` is omitted, a `renderer` field on the file is used.

Styled Python needs reportlab on `MORNING_BRIEF_PYTHON` or `python3`. Fonts: `MORNING_BRIEF_FONT_DIR` (default `vendor/styled-pdf/fonts`). Timezone: `MORNING_BRIEF_TZ` (default UTC). JS port of the draw code: [styled-js.md](styled-js.md).

## Model

`model.mjs` `validateModel` is the contract. Required: `date` (`YYYY-MM-DD`), `weather.summary` string, `todos` list of `{id, text}`. Optional:

| Field | Shape |
|---|---|
| renderer | `plain` or `styled` |
| weather.week | list of `{date}` plus strip fields (`high`, `low`, `day_short`, `name`, `wind`, `wind_dir`, `day_pop`, …) |
| weather.rain | list of `{date, window, pop?, label?}` |
| events | today's calendar rows (plain renderer) |
| calendar.days | seven `{date: M/D, events}` rows (styled strip) |
| todos[].score, day, day_tag, hire_out, held | styled chips and hired-out / held blocks |
| todos[].suggested_time | `morning`, `midday`, `afternoon`, `evening`, or `anytime`. The brief fills it. Both renderers print it |
| timezone | IANA name |
| weather_style | `A`, `B`, `C`, or `classic` |
| sunday | boolean rest-day page |
| source_label | footer text |

Live weather always requests a 7-day daily+hourly Open-Meteo forecast. The plain renderer prints `summary` only.

`calendar-write.mjs` reads ICS text only. It sets `recurring: true` when `RRULE` or `RECURRENCE-ID` is present and omits `recurring` otherwise. It does not expand RRULE.

`hide-recurring.mjs` drops a timed event when a pattern matches as a whole word at the end of the title (case-insensitive) and `recurring` is not `false`. All-day events stay. Omitting `--hide` hides nothing. The brief CLI calls this module after it loads `calendar.json`.

Print is CUPS/`lp` `-d <printer>` plus one `-o` per `lp_options` entry. Absent printer without `--no-print` exits nonzero. Tests use `--no-print`.

## Deploy and check

`deploy.sh` copies the pin SHA tree into the deploy dir (excludes `local_rules.json`, caches, logs, venv, `node_modules`, engine runtime JSON). It fills `systemd/*.service` and `*.timer` placeholders (`WorkingDirectory`, `ExecStart`, `OnCalendar`) from consumer config and copies them into `${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/` when they differ (backup the previous file). Any unit copy runs `systemctl --user daemon-reload`. It never starts, enables, or restarts a unit. No sudo.

`check.sh` compares the deploy dir and installed units to the pin tree. Missing rest-day JSON or pin, or drift, prints `check: <reason>` on stderr and exits 1. Match prints `OK`.

## Queue view and ledger PDF

Tag-filtered work queue and a one-page navy ledger. `morning-brief_queue-cli.mjs` reads todo JSON and a config JSON, then writes a US Letter PDF. `--png` runs `pdftoppm`.

### Tag filter

`filterByTags(todos, { include_tags, exclude_tags })` is case-insensitive.

- `include_tags` set: keep items that have at least one listed tag. Missing or empty `tags` drop out
- `exclude_tags` only: drop items that have a listed tag. Missing or empty `tags` stay
- both: include match, then exclude

`rest-day` `exclude_tags` uses this filter when the profile weekday applies.

### Dedupe

`dedupeTodos` keeps the first item per trimmed `source_id`, else per `normalizeText` `ALNUM` ([Fingerprint](../../docs/glossary.md#fingerprint)). The kept row takes the earlier `due` and the lower numeric `priority` when a later duplicate has one.

### Urgency

`classifyUrgency(due, today)` → `overdue` / `today` / `week` / `later`. Labels: OVERDUE, TODAY, THIS WK, LATER. `week` is due in 1 through 7 days. Missing due is `later`.

### Sections

Config `{ title, subtitle, footer, include_tags, exclude_tags, sections }`. Each section `{ id, name, source, match_tags, match_area, default, note }`. First match wins. `default: true` is the catch-all. Order follows `sections`. Items sort by urgency then due. Header counts are overdue, today, week, later.

### CLI

```text
node morning-brief_queue-cli.mjs --in FILE --config FILE --out FILE [--date YYYY-MM-DD] [--png] [--json]
```

All titles, sources, footer, and items come from JSON. The CLI prints `y`, `clearance`, and `overflow`. `--json` prints the queue and layout.

Fixtures: [`fixtures/morning-brief_queue.json`](fixtures/morning-brief_queue.json), [`fixtures/morning-brief_queue-config.json`](fixtures/morning-brief_queue-config.json).

## Rest-day page

Filtered list, weather, today's calendar. Omit scores, placement tags, overdue badges, and hire-out. US Letter. Overflow onto another page is allowed.

## Factory signal

The sheet and queue stay local. When a to-do asks for a codebase or AI-setup change, emit through `development/intake/scripts/emit-change-request.mjs` with a generic title. Otherwise never touch `.ai/intake/signals.jsonl`. Contract: [Personal sources](../../development/intake/references/sub-intake.md#personal-sources).

Related: [`weekend-list`](../weekend-list/SKILL.md), [`calendar-facts`](../calendar-facts/SKILL.md).
