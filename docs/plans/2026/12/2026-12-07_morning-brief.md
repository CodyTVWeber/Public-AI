# Morning brief as a generic life tool

Date: 2026-12-07
**Branch:** `cursor/morning-brief-plan-28bd`
**Status:** planned

## Context

Align skipped: `assess.sh` size small, vagueness low, `suggest_align` false. The owner named the seam, the privacy split, deploy/check, pin, and cutover constraint. Remaining owner decisions sit at the end.

Read from: `origin/main` `e9f58e35b9f4fb9a9d8bd3f96ba530bafa0c4ce9`. Private consumer read for structure only; none of its household content is copied here.

Lead: project AI per repo. This pack owns the generic tool. The consumer repo (separate agent) owns config, pin, and device deploy.

This PR: plan plus the process floor in [muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md). No tool code until the owner OKs the plan.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Brief | One printable daily sheet: to-dos, weather, calendar | A status email |
| Rest-day | Config profile: weekday set + allow/deny matchers. Empty allow lists = no extra filter | A hardcoded weekday in code |
| Consumer | Private repo that pins this pack and holds household config | A public-ai-sync install of AI files |
| Deploy dir | On-device tree the user timer runs from | The git work tree |
| Pin | Consumer-tracked SHA of this pack that deploy copies | An npm semver of `public-ai-sync` |
| Process | Recurring ops: timers, deploy, filters, print. Merged scripts | An OS process |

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

## Why this approach

Printable daily planning already sits in `life/` ([weekend-list](../../../../life/weekend-list/SKILL.md)). The missing kit is a scheduled sheet from to-dos + weather + calendar, with a rest-day profile as config, not as a second program.

Skeleton owns the run: CLI, filter, render, deploy, check. Muscles write those scripts. Routines call them ([muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md)).

Expand → migrate → contract: pack lands unused; consumer pins and overlays; ExecStart switches after a `--no-print` proof on the box; in-tree consumer copy of generic code leaves last.

## Architecture

```mermaid
flowchart LR
  subgraph pack [life/morning-brief]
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
    Overlay[on-device local_rules.json]
  end
  subgraph box [Linux user session]
    Units[systemd --user units]
    Out[PDF and print]
  end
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
| To-dos | Adapter interface + fixture source | Live adapter + secrets on device |
| Rest-day | Matcher engine, empty defaults | Profile JSON (weekday set, lists) |
| Weather / calendar / print | Adapters behind config keys | Coords, calendar files, CUPS name |
| Scores / placement | Optional module; rest-day skips | Horizon, capacity, engine YAML |
| Units | Templates with placeholders | Filled OnCalendar, ExecStart, WorkingDirectory |
| Deploy / check | Scripts in the pack | Pin SHA, overlay paths, `--user` no sudo |

Pack never starts a service. The existing user timer stays enabled. Cutover is an ExecStart path change after proof, not a second timer.

## Slices

Later PRs, after owner OK. This PR does not implement them.

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| rest-day | Config-driven rest-day profile; empty defaults; weekday set in JSON | support ~200 | none | `life/morning-brief/rest-day.mjs`, schema, tests |
| cli-pdf | Fixture to-dos + weather + calendar → PDF; `--no-print` | app ~400 | rest-day | `life/morning-brief/brief.mjs`, fixtures |
| layout | One-sheet adaptive header (weather + calendar) and to-do list | app ~600 | cli-pdf | `life/morning-brief/render*.mjs` |
| scores | Optional combiner/placement; rest-day omits scores and tags | app ~400 | cli-pdf | `life/morning-brief/engine/**` |
| deploy-check | Copy pin tree; install differing `--user` units; daemon-reload; never start; check fails with a reason | support ~250 | cli-pdf | `life/morning-brief/deploy.sh`, `check.sh`, unit templates |
| skill | Skill + catalog + `life/README.md` + fictional examples | docs ~120, support ~40 | rest-day | `life/morning-brief/SKILL.md`, `CATALOG.md`, manifest `other` + `assistant` |

Safest first: rest-day (pure, empty config is a no-op). Riskiest last: deploy-check then consumer ExecStart switch (consumer PR). `layout` may split if it crosses the app warn band.

## Concrete steps

### This PR

1. Extend [muscles-and-skeleton](../../../../shared/muscles-and-skeleton.md) with **Process**: merged scripts; no device hand edits; routines call scripts. Pointers: `AGENTS.md`, [shared/README.md](../../../../shared/README.md), [repo/ai-setup/AGENTS.md](../../../../repo/ai-setup/AGENTS.md). `repo/setup-repo/scripts/check-copies.sh --fix`.
2. Land this plan. No `life/morning-brief/` code.

### rest-day

3. Schema: `{weekdays:[0-6], allow_areas, allow_tags, override_tags, allow_keywords, deny_keywords}`. Missing file or empty allow lists → no extra filter.
4. Word-boundary keyword match. First-match override tags beat deny lists. Tests use fictional tokens only (`garden`, `invoice`).
5. Weekday set in config selects the profile. Code has no household weekday and no household keyword defaults.

### cli-pdf

6. `brief.mjs`: `--date`, `--out`, `--no-print`, `--rest-day`, `--source=fixture|adapter`. Fixture source is the test seam.
7. Adapter interface: list open to-dos as `{id,text,notes,tags,completed}`. Live adapter and secrets stay in the consumer.
8. Weather and calendar adapters read config paths / coords. Missing config → explicit unavailable note, still write a PDF.
9. Print is a CUPS/`lp` adapter from config. Absent printer + not `--no-print` → nonzero. Deployed timer uses print; tests use `--no-print`.

### layout

10. One sheet target; overflow allowed when the list cannot fit. Tests assert page count on fixtures, not pixels of a household sheet.
11. Rest-day page: filtered list, weather, today's calendar; omit scores, placement tags, overdue badges, hire-out.

### scores

12. Optional. Rest-day skips the engine and does not overwrite its outputs. Weekday run may call it when present.
13. Horizon, capacity, protected windows: consumer config. Pack ships a fictional schema and engine stub tests.

### deploy-check

14. `deploy.sh`: rsync pin tree into deploy dir; exclude `local_rules.json`, caches, logs, venv, `node_modules`, engine runtime JSON. Copy `systemd/*.service` and `*.timer` into `${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/` when `cmp` differs (backup the old file). On any copy, `systemctl --user daemon-reload`. Never `start`, `enable`, or `restart`.
15. Unit templates in the pack use placeholders (`WorkingDirectory`, `ExecStart`, `OnCalendar`). Deploy fills them from consumer config. `ExecStartPre` may call `deploy.sh` so the timer refreshes from the pin before the brief.
16. `check.sh`: fetch is allowed; compare deploy dir tracked files to the pin tree (same excludes); compare installed units to filled templates; confirm rest-day JSON and pin file exist. Fail: `check: <reason>` on stderr, exit 1. Pass: `OK`.
17. No sudo. systemd `--user` only.

### skill

18. `life/morning-brief/SKILL.md`: when to run, config keys, deploy/check commands. Catalog class `other`. `assistant` bundle. `node repo/install-self-skills.mjs`.
19. Examples: fictional identity (`Your Name`, `City, ST`, RFC 5737 printer). No real names, coords, schedules, or household lists.

### Consumer (other agent; not this repo)

20. Pin file records pack SHA. Deploy copies `$PUBLIC_AI_DIR` at that SHA, `life/morning-brief/`.
21. Rest-day JSON committed. `local_rules.json` gitignored on the device (title rewrites, ranks, identity, printer).
22. Keep the existing user timer enabled. After pack `--no-print` on the box matches the old CLI on the same date, switch `ExecStart` to the pack CLI in the same unit file, deploy, check. Do not add a second timer. Remove the in-tree generic copy last.

## Risks

- (non-blocking) JS port of a large layout module misses a visual rule. Mitigation: fixture PDFs + page-count tests; owner eyeballs one `--no-print` sheet before ExecStart switch
- (non-blocking) ExecStart switch misses a morning. Mitigation: `Persistent=true` stays; deploy never stops the timer; switch only after `--no-print` proof
- (non-blocking) Example JSON grows household lists. Mitigation: AC-6; privacy `--strict` on this pack
- (non-blocking) Owner picks Python. Then `.languageexempt` for that tree only; still no household content

## Acceptance criteria

- AC-1: CLI with fixture inputs writes a PDF
- AC-2: rest-day filter reads a config profile; empty allow lists apply no extra filter; no household weekday or keyword list lives in pack code
- AC-3: check script exits nonzero with a reason on planted code, unit, or config drift
- AC-4: deploy installs units when they differ, runs `daemon-reload`, does not start a service; the existing user timer stays enabled
- AC-5: consumer pin names the pack SHA that deploy copies
- AC-6: pack examples contain no personal identity, coordinates, printer of a real device, or household keyword lists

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

## Out of scope

- Tool code in this PR
- Consumer-repo edits (other agent)
- Hand edits on the device
- Household names, rest-day lists, schedule, printer, coords, layout preferences, calendar or to-do data in this pack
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
