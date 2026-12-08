# Morning brief as a generic life tool

Date: 2026-12-07
**Branch:** `cursor/morning-brief-plan-28bd`
**Status:** planned

## Context

Align skipped: `assess.sh` size small, vagueness low, `suggest_align` false. The owner named the seam, the privacy split, deploy/check, pin, and cutover constraint. Remaining owner decisions sit at the end.

Read from: `origin/main` `e9f58e35b9f4fb9a9d8bd3f96ba530bafa0c4ce9`. Private consumer read for structure only; none of its household content is copied here.

Lead: project AI per repo. This pack owns the generic tool. The consumer repo (separate agent) owns config, pin, and device deploy.

This PR: plan plus the process floor in [muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md). No tool code until the owner OKs the plan.

The calendar adapter reads a file. A consumer routine prompt writes that file. Pack scripts replace that prompt: an ICS/CalDAV writer, then a config-driven hide filter before render.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Brief | One printable daily sheet: to-dos, weather, calendar | A status email |
| Rest-day | Config profile: weekday set + allow/deny matchers. Empty allow lists = no extra filter | A hardcoded weekday in code |
| Consumer | Private repo that pins this pack and holds household config | A public-ai-sync install of AI files |
| Deploy dir | On-device tree the user timer runs from | The git work tree |
| Pin | Consumer-tracked SHA of this pack that deploy copies | An npm semver of `public-ai-sync` |
| Process | Recurring ops: timers, deploy, filters, print. Merged scripts | An OS process |
| Calendar doc | `{title, days:[{date, events}]}` JSON the brief reads | A live CalDAV session |
| Hide-recurring | Config title patterns that drop a timed event when it recurs | Hiding a one-off |

Personal facts stay out of this pack ([calendar-facts](../../../../life/calendar-facts/SKILL.md), [PRIVACY.md](../../../../repo/PRIVACY.md)).

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Home | `life/morning-brief/` (spoken domain [skills-tree](../../../../shared/skills-tree.md) `life`) | `shared/`, a second top folder, or a skill-only prompt |
| Language | JavaScript + Bash per [scripting-languages](../../../../shared/scripting-languages.md) | Python in this pack (only if owner picks the exempt path in Owner decisions) |
| Rest-day | One config profile: weekday set, allow/deny/override matchers, empty defaults | Hardcoded weekday, hardcoded keyword lists, a second CLI |
| Personal data | Consumer config + gitignored on-device `local_rules.json` | Identity, coords, printer, schedule, keyword lists in this pack |
| Deploy | Pack script copies tracked files into deploy dir; installs systemd `--user` units when they differ; `daemon-reload`; never starts a service | Hand-copied units; `systemctl start`; root/sudo |
| Check | Script exits nonzero with a reason on code, unit, or config drift vs pin + consumer overlay | Silent drift; compare to a dirty work tree |
| Pin | Consumer tracks pack SHA; deploy copies that tree | Floating `main`; embedding the tool in `public-ai-sync` AI-file install |
| Process floor | Extend [muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md) (this PR) | A second rule file; a process skill; prompt-only routines |
| Consumer starting point | Rest-day JSON committed, deploy installs the timer, check script exists. Other agent. | Rewriting the live timer in this PR |
| Calendar file | Pack writer: ICS/CalDAV text → `calendar.json`. Routine prompt is not the writer | Vendor HTTP client in this pack; a prompt that emits JSON |
| Hide-recurring | JSON `hide_title_patterns`; apply after load, before render. Empty list = hide nothing | Hardcoded titles in pack code; hide one-offs by title alone |

## Why this approach

Printable daily planning already sits in `life/` ([weekend-list](../../../../life/weekend-list/SKILL.md)). The missing kit is a scheduled sheet from to-dos + weather + calendar, with a rest-day profile as config, not as a second program.

Skeleton owns the run: CLI, ICS writer, hide filter, rest-day filter, render, deploy, check. Muscles write those scripts. Routines call them ([muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md)).

Expand → migrate → contract: pack lands unused; consumer pins and overlays; ExecStart switches after a `--no-print` proof on the box; in-tree consumer copy of generic code leaves last.

## Architecture

```mermaid
flowchart LR
  subgraph pack [life/morning-brief]
    Write[ICS writer]
    Hide[hide-recurring]
    CLI[brief CLI]
    Filter[rest-day filter]
    Render[PDF]
    Scores[optional scores]
    Deploy[deploy script]
    Check[check script]
  end
  subgraph consumer [Consumer]
    Pin[pin SHA]
    Rest[rest-day JSON]
    HideCfg[hide-title JSON]
    Overlay[on-device local_rules.json]
    Ics[ICS or CalDAV export]
  end
  subgraph box [Linux user session]
    Units[systemd --user units]
    Out[PDF and print]
  end
  Ics --> Write
  Write --> Hide
  HideCfg --> Hide
  Hide --> CLI
  Pin --> Deploy
  Rest --> Filter
  Overlay --> CLI
  Deploy --> Units
  Units --> CLI
  CLI --> Filter --> Render --> Out
  CLI --> Scores
  Check --> Pin
  Check --> Units
```

| Layer | Pack | Consumer / device |
| --- | --- | --- |
| CLI | `brief` flags: date, out, no-print, rest-day, source | Wrapper env: deploy dir, config paths |
| Calendar write | ICS/CalDAV text → `calendar.json`; `recurring` from RRULE or RECURRENCE-ID | Export file path; no vendor API secrets in the pack |
| Hide-recurring | Matcher on `hide_title_patterns`; empty = no-op | Pattern JSON (household titles stay in the consumer) |
| To-dos | Adapter interface + fixture source | Live adapter + secrets on device |
| Rest-day | Matcher engine, empty defaults | Profile JSON (weekday set, lists) |
| Weather / calendar / print | Adapters behind config keys. Calendar adapter reads the file the writer produced | Coords, ICS path, CUPS name |
| Scores / placement | Optional module; rest-day skips | Horizon, capacity, engine YAML |
| Units | Templates with placeholders | Filled OnCalendar, ExecStart, WorkingDirectory |
| Deploy / check | Scripts in the pack | Pin SHA, overlay paths, `--user` no sudo |

Pack never starts a service. The existing user timer stays enabled. Cutover is an ExecStart path change after proof, not a second timer.

## Slices

Later PRs, after owner OK. This PR does not implement them.

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rest-day | Config-driven rest-day profile; empty defaults; weekday set in JSON | support ~200 | none | `life/morning-brief/rest-day.mjs`, schema, tests |
| cal-write | ICS/CalDAV export → `calendar.json`; `recurring` from RRULE / RECURRENCE-ID | support ~220 | none | `life/morning-brief/calendar-write.mjs`, `fixtures/sample.ics`, `scripts/tests/calendar-write.test.mjs` |
| hide-recurring | Config title patterns hide a timed event when it recurs; apply before render | support ~120 | none | `life/morning-brief/hide-recurring.mjs`, `fixtures/hide-recurring.json`, `scripts/tests/hide-recurring.test.mjs` |
| cli-pdf | Fixture to-dos + weather + calendar → PDF; `--no-print` | app ~400 | rest-day, cal-write, hide-recurring | `life/morning-brief/brief.mjs`, fixtures |
| layout | One-sheet adaptive header (weather + calendar) and to-do list | app ~600 | cli-pdf | `life/morning-brief/render*.mjs` |
| scores | Optional combiner/placement; rest-day omits scores and tags | app ~400 | cli-pdf | `life/morning-brief/engine/**` |
| deploy-check | Copy pin tree; install differing `--user` units; daemon-reload; never start; check fails with a reason | support ~250 | cli-pdf | `life/morning-brief/deploy.sh`, `check.sh`, unit templates |
| skill | Skill + catalog + `life/README.md` + fictional examples | docs ~120, support ~40 | rest-day | `life/morning-brief/SKILL.md`, `CATALOG.md`, manifest `other` + `assistant` |

Safest first: rest-day, then cal-write, then hide-recurring (pure, empty config is a no-op). Riskiest last: deploy-check then consumer ExecStart switch (consumer PR). `layout` may split if it crosses the app warn band.

## Concrete steps

### This PR

1. Extend [muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md) with **Process**: merged scripts; no device hand edits; routines call scripts. Pointers: `AGENTS.md`, [shared/README.md](../../../../shared/README.md), [repo/ai-setup/AGENTS.md](../../../../repo/ai-setup/AGENTS.md). `repo/setup-repo/scripts/check-copies.sh --fix`.
2. Land this plan. No `life/morning-brief/` code.

### rest-day

3. Schema: `{weekdays:[0-6], allow_areas, allow_tags, override_tags, allow_keywords, deny_keywords}`. Missing file or empty allow lists → no extra filter.
4. Word-boundary keyword match. First-match override tags beat deny lists. Tests use fictional tokens only (`garden`, `invoice`).
5. Weekday set in config selects the profile. Code has no household weekday and no household keyword defaults.

### cal-write

6. `calendar-write.mjs --ics FILE --out calendar.json`. Input is ICS text (CalDAV export is ICS; a hosted CalDAV mailbox is one source). No vendor HTTP client in this pack.
7. Unfold folded ICS lines. Parse `VEVENT`. Skip events with empty `SUMMARY`.
8. Set `recurring: true` when the event has `RRULE` or `RECURRENCE-ID`. Omit `recurring` when neither is present. Do not expand RRULE into extra instances; export instances as they appear.
9. Output `{title, days:[{date, events}]}`. Each event: `title`, `time`, `place`, `allday`, `canceled`; `recurring` only when known. Date keys `M/D` unless owner picks ISO.
10. Fixture `fixtures/sample.ics` (fictional only): `Team standup` with `RRULE`; `Weekly review` with `RECURRENCE-ID`; `One-off planning` with neither. Test: writer JSON has `recurring: true` on the first two and omits the field on the third. Include one folded `SUMMARY` line in the fixture.

### hide-recurring

11. Config `{hide_title_patterns: string[]}`. Missing file or empty list → hide nothing.
12. A timed event hides when its title matches a pattern (word-boundary, case-insensitive) and `recurring` is not `false` (true or omitted). All-day events never hide. A one-off (`recurring: false`) with the same title stays.
13. Apply after the calendar adapter loads the file, before render. Brief CLI calls this module; it does not re-implement the matchers.
14. Fixture `fixtures/hide-recurring.json`: `["standup","focus-block"]` only. Tests: recurring `Team standup` hides; `recurring: false` `Team standup` stays; all-day `Team standup` stays; `Homework standup prep` does not match `standup`; empty config hides nothing. No household titles in pack fixtures.

### cli-pdf

15. `brief.mjs`: `--date`, `--out`, `--no-print`, `--rest-day`, `--source=fixture|adapter`. Fixture source is the test seam.
16. Adapter interface: list open to-dos as `{id,text,notes,tags,completed}`. Live adapter and secrets stay in the consumer.
17. Weather adapter reads config coords. Calendar adapter reads `calendar.json` only (the writer’s output). Missing config → explicit unavailable note, still write a PDF. Loaded events pass through hide-recurring before render.
18. Print is a CUPS/`lp` adapter from config. Absent printer + not `--no-print` → nonzero. Deployed timer uses print; tests use `--no-print`.

### layout

19. One sheet target; overflow allowed when the list cannot fit. Tests assert page count on fixtures, not pixels of a household sheet.
20. Rest-day page: filtered list, weather, today's calendar; omit scores, placement tags, overdue badges, hire-out.

### scores

21. Optional. Rest-day skips the engine and does not overwrite its outputs. Weekday run may call it when present.
22. Horizon, capacity, protected windows: consumer config. Pack ships a fictional schema and engine stub tests.

### deploy-check

23. `deploy.sh`: rsync pin tree into deploy dir; exclude `local_rules.json`, caches, logs, venv, `node_modules`, engine runtime JSON. Copy `systemd/*.service` and `*.timer` into `${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/` when `cmp` differs (backup the old file). On any copy, `systemctl --user daemon-reload`. Never `start`, `enable`, or `restart`.
24. Unit templates in the pack use placeholders (`WorkingDirectory`, `ExecStart`, `OnCalendar`). Deploy fills them from consumer config. `ExecStartPre` may call `deploy.sh` so the timer refreshes from the pin before the brief.
25. `check.sh`: fetch is allowed; compare deploy dir tracked files to the pin tree (same excludes); compare installed units to filled templates; confirm rest-day JSON and pin file exist. Fail: `check: <reason>` on stderr, exit 1. Pass: `OK`.
26. No sudo. systemd `--user` only.

### skill

27. `life/morning-brief/SKILL.md`: when to run, config keys, `calendar-write.mjs`, hide-recurring, deploy/check commands. Catalog class `other`. `assistant` bundle. `node repo/install-self-skills.mjs`.
28. Examples: fictional identity (`Your Name`, `City, ST`, RFC 5737 printer). No real names, coords, schedules, or household lists.

### Consumer (other agent; not this repo)

29. Pin file records pack SHA. Deploy copies `$PUBLIC_AI_DIR` at that SHA, `life/morning-brief/`.
30. Rest-day JSON committed. Hide-pattern JSON committed (household patterns stay here). `local_rules.json` gitignored on the device (title rewrites, ranks, identity, printer).
31. The consumer routine that wrote `calendar.json` from a prompt execs `calendar-write.mjs` instead. Same ICS/CalDAV export path. No second timer unless owner picks one.
32. Keep the existing user timer enabled. After pack `--no-print` on the box matches the old CLI on the same date, switch `ExecStart` to the pack CLI in the same unit file, deploy, check. Do not add a second timer. Remove the in-tree generic copy last.

## Risks

- (non-blocking) JS port of a large layout module misses a visual rule. Mitigation: fixture PDFs + page-count tests; owner eyeballs one `--no-print` sheet before ExecStart switch
- (non-blocking) ExecStart switch misses a morning. Mitigation: `Persistent=true` stays; deploy never stops the timer; switch only after `--no-print` proof
- (non-blocking) Example JSON grows household lists. Mitigation: AC-6, AC-8 fixtures; privacy `--strict` on this pack
- (non-blocking) Owner picks Python. Then `.languageexempt` for that tree only; still no household content
- (non-blocking) ICS without RRULE expansion drops series instances the export omitted. Mitigation: owner decision 14; writer documents no expansion

## Acceptance criteria

- AC-1: CLI with fixture inputs writes a PDF
- AC-2: rest-day filter reads a config profile; empty allow lists apply no extra filter; no household weekday or keyword list lives in pack code
- AC-3: check script exits nonzero with a reason on planted code, unit, or config drift
- AC-4: deploy installs units when they differ, runs `daemon-reload`, does not start a service; the existing user timer stays enabled
- AC-5: consumer pin names the pack SHA that deploy copies
- AC-6: pack examples contain no personal identity, coordinates, printer of a real device, or household keyword lists
- AC-7: ICS fixture with `RRULE` and `RECURRENCE-ID` writes `calendar.json` with `recurring: true` on those events; a one-off omits `recurring`
- AC-8: hide-recurring with placeholder patterns drops a recurring matching timed title, keeps a one-off of the same title and an all-day match; empty patterns hide nothing

## Monitoring plan

Touches data: no

Laptop user session after the consumer ExecStart switch. Baseline: `systemctl --user is-active` on the existing timer, last `journalctl --user` result, and one `--no-print` PDF, captured before the switch.

| Signal | Kind | Criteria | Source | Query or command | Baseline | Threshold rule | Cadence | Failure means | Action or owner |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pdf_written | works | AC-1 | device | brief CLI `--no-print` on fixture date writes the out path | file exists before switch | equals 0 | 1d | No sheet | Owner reruns `--no-print`; keep timer |
| rest_day_filter | probe | AC-2 | device | fixture with empty vs filled profile, count of shown lines | empty-profile count | equals empty on empty profile | 1d | Filter ignores config | Revert ExecStart; owner |
| check_drift | error | AC-3 | device | `check.sh` after a planted unit mismatch | exit 0 on clean tree | equals 1 on plant | 1d | Drift silent | Owner; do not switch |
| timer_enabled | works | AC-4 | systemd | `systemctl --user is-enabled` on the brief timer | enabled | equals enabled | 1d | Timer off | Owner `enable` the same unit; never a second timer |
| pin_sha | probe | AC-5 | consumer | pin file SHA equals tree deploy copied | SHA before switch | equals pin | 1d | Deployed tree is not the pin | Redeploy from pin; owner |
| example_privacy | error | AC-6 | pack CI | `repo/check-privacy.sh --strict` on the tool tree | 0 findings | equals 0 | 1d | Household content in pack | Block merge; strip |
| calendar_write | probe | AC-7 | device | `calendar-write.mjs --ics fixture --out FILE` then JSON `recurring` on RRULE event | FILE exists | equals true on RRULE event | 1d | File stale or `recurring` missing | Owner reruns writer; keep timer |
| hide_recurring | probe | AC-8 | device | hide-recurring on fixture calendar with placeholder patterns | shown count before switch | equals one-off plus all-day | 1d | Recurring title still prints | Revert ExecStart; owner |

Window: next two timer fires after the ExecStart switch. Cadence: 1d. Stop early if the timer is disabled or the check script fails on a clean tree.

Rollback: restore the previous unit file from the deploy backup suffix; `daemon-reload`; do not `start`. Timer `Persistent=true` catches a missed fire.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `brief.mjs --source fixture --no-print --out FILE` creates FILE | atdd |
| system | critical | AC-2 | empty rest-day profile shows the same fixture tasks as no profile; a filled profile drops a deny-keyword task and keeps an allow-keyword task | atdd |
| api | critical | AC-3 | `check.sh` prints `check:` plus a reason and exits 1 after a planted unit or file mismatch | script |
| system | happy | AC-4 | deploy copies a differing unit, runs `daemon-reload`, and the test spy records no `start`/`enable`/`restart` | atdd |
| api | happy | AC-5 | deploy reads the pin SHA and copies that tree | atdd |
| system | common | AC-6 | pack example JSON has no identity name, coords, printer, or household keyword list | script |
| api | happy | AC-7 | `calendar-write.mjs` on `fixtures/sample.ics` writes `calendar.json` with `recurring: true` on RRULE and RECURRENCE-ID events and omits `recurring` on the one-off | atdd |
| api | critical | AC-8 | hide-recurring with `fixtures/hide-recurring.json` drops recurring `Team standup`, keeps one-off `Team standup` and all-day `Team standup`, and hides nothing when patterns are empty | atdd |

## Out of scope

- Tool code in this PR
- Consumer-repo edits (other agent)
- Hand edits on the device
- Household names, rest-day lists, schedule, printer, coords, layout preferences, calendar or to-do data in this pack
- Vendor calendar HTTP APIs
- RRULE series expansion (unless owner picks it)
- Merge of this PR without owner OK
- `public-ai-sync` growing a print pipeline
- Force-push or push to `main`

## Owner decisions

Confirm or replace each default before implement.

| # | Question | Default in this plan | Alternative |
| --- | --- | --- | --- |
| 1 | Language | JavaScript + Bash | Python tree with `.languageexempt` (vendored-tool exception) |
| 2 | Pin | Consumer SHA file + `$PUBLIC_AI_DIR` | npm package, submodule, or subtree |
| 3 | Live to-do adapters in first ship | Fixture + one adapter interface | Several live adapters in the first ship |
| 4 | Scores / placement in first ship | Optional later slice | Required with layout |
| 5 | Rest-day trigger | Weekday set in config | Extra calendar flag, or both |
| 6 | Print | Pack CUPS/`lp` adapter | Consumer hook script only |
| 7 | Weather | One HTTP weather adapter behind config | Pluggable from day one |
| 8 | Cutover | Switch ExecStart after `--no-print` proof; no second timer | Parallel timer |
| 9 | Skill bundle | `other` + `assistant` | `other` only |
| 10 | Rest-day JSON | Committed in consumer | On-device `local_rules.json` only |
| 11 | Unit files | Pack templates, deploy fills placeholders | Generate units from JSON only |
| 12 | Layout first ship | One-sheet adaptive header + list | Fixed minimal list, layout later |
| 13 | Calendar writer input | ICS/CalDAV text only | Also a vendor JSON dump |
| 14 | RRULE expansion | None; instances as exported | Expand series in the writer |
| 15 | Hide-pattern match | Word-boundary, case-insensitive | Regex strings in config |
| 16 | Omitted `recurring` | Writer omits the field; hide filter treats omitted as hide-candidate | Hide only when `recurring` is true |
| 17 | Hide-pattern JSON | Committed in consumer | On-device `local_rules.json` only |
| 18 | When the writer runs | Consumer routine execs the pack script | Second systemd timer, or brief `ExecStartPre` |
| 19 | `calendar.json` date keys | `M/D` | ISO dates |
