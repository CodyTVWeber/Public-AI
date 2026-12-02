# Log-error intake pilot

Date: 2026-12-01
**Branch:** `cursor/log-error-intake-8bb9`
**Status:** implemented

## Context

Read from: `origin/main` `e8b20f56671b54f24cce712b6722155010d1cb71`.

The factory line starts at align ([README](../../../../README.md), [plan-implement-review](../../../../skills/development/chains/plan-implement-review/SKILL.md)). Nothing admits an error log into that line. `skills/development/plan/align/scripts/assess.sh` on this task: size small, vagueness low, `suggest_align` false. Align skipped: the user named the pilot and the loop.

## Terms

| Term | Meaning |
| --- | --- |
| Signal | One NDJSON log line |
| Admit | The line matches the pattern config |
| Ticket | The common work-item object written for an admitted line |
| Spawn handoff | A JSON record that names `plan-implement-review` and carries the ticket. The skill tells the agent to launch one factory run from it. The script writes the record and does not launch a process |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Source | Log lines only | Bug forms, feature requests |
| Pattern | Config JSON: `level` equals `error` and `message` contains `message` | A free regex, a rate threshold |
| Non-match | Exit 0, empty stdout, no files. Blank lines, non-JSON, and other levels are non-matches | A summary object for drops |
| Ticket shape | `source`, `source_id`, `kind`, `title`, `body`, `fingerprint`, `signals` | A tracker post (`ticket` skill still needs `Aligned: yes`) |
| Factory entry | Handoff `flow` is `plan-implement-review`, phases `plan`, `implement`, `review` | `align` (needs a person), a live cloud-agent launch inside the test |
| Home | `skills/development/intake/intake-logs/`, class `experimental` | `skills/experimental/` (intake is a factory station) |
| Who writes | One implementer, `role=feature`, owns every file including the test. Worktrees are banned | A second `script` worker on the same checkout |

## Why this approach

One config and one script decide admit or drop. The ticket object is the contract later sources can fill. The handoff is the kickoff: the skill spawns; the script only records the spawn. A test can see both outcomes without starting an agent.

## Concrete steps

One slice. One checkout.

1. `skills/development/intake/intake-logs/pattern.json`: `{"level":"error","message":"unhandled"}`.
2. `skills/development/intake/intake-logs/scripts/intake-log.mjs`. Usage: `intake-log.mjs [--config FILE] [--input FILE] [--out DIR]`. Default config is `pattern.json` beside the skill. No `--input` reads stdin. `--help` exits 0. Unknown args exit 2.
3. For each line, skip blank. Parse JSON. Admit when `level` equals the config `level` and `message` contains the config `message` (case-sensitive). Anything else: emit nothing.
4. An admitted line prints one JSON object, one line: `{ticket, spawn}`. With `--out`, also write `ticket-<fingerprint>.json` and `spawn-<fingerprint>.json` in that directory.
5. Ticket fields: `source` `logs`; `kind` `bug`; `source_id` and `fingerprint` are the same sha256 hex of `level`, `message`, and `service` joined by newlines (`service` empty when absent); `title` is `<service>: <message>` when `service` is a non-empty string, otherwise `message`; `body` is three lines `level=`, `service=`, `message=`; `signals` is `["level=error","message~<config message>"]`.
6. Spawn fields: `flow` `plan-implement-review`; `phases` `["plan","implement","review"]`; `ticket` the ticket object.
7. `SKILL.md` name `intake-logs`. Under 60 lines. States the trigger, the ticket fields, and the handoff: after the script admits a line, spawn one agent whose task is that ticket and whose phases are `plan,implement,review`. Point at the script. `README.md` is one line.
8. `skills/development/intake/README.md` lists the skill. One row on `skills/development/README.md`. One row in `rules/skills-tree.md` (`intake` under `development`). `scripts/lint/check-copies.sh --fix` so the assets copy matches.
9. Class `experimental` in `skills/repo/setup-repo/assets/skills-manifest.json` and one `skills/CATALOG.md` row.
10. `skills/development/intake/intake-logs/scripts/tests/intake-log.test.mjs` (`node --test`):
    - a line `{"level":"error","message":"unhandled boom","service":"api"}` exits 0, prints one object, writes both files, ticket `source` is `logs`, `kind` is `bug`, `title` is `api: unhandled boom`, spawn `flow` is `plan-implement-review`
    - `{"level":"info","message":"unhandled boom"}` exits 0, stdout is empty, `--out` dir has no files
    - `{"level":"error","message":"disk full"}` and the text `not json` do the same
    - `--help` exits 0; a bad flag exits 2

## Acceptance criteria

- AC-1: A matching log line yields a ticket and a `plan-implement-review` spawn handoff
- AC-2: A non-matching line yields no stdout and no files
- AC-3: `intake-logs` is an experimental skill and `check-skill-catalog.sh` exits 0

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | Running `intake-log.mjs` on a log line whose level is error and whose message contains `unhandled` writes a ticket file and a spawn handoff for `plan-implement-review` | script |
| system | critical | AC-2 | Running `intake-log.mjs` on a log line that fails the pattern writes no file and prints nothing | script |
| api | happy | AC-1 | The ticket JSON has source `logs`, kind `bug`, and a fingerprint, and the spawn JSON names flow `plan-implement-review` | script |
| api | critical | AC-3 | `scripts/lint/check-skill-catalog.sh` exits 0 with `intake-logs` in class experimental | script |

## Monitoring plan

No runtime change: monitoring skipped.

## Out of scope

- Bug-report forms and feature-request forms
- Polling, subscriptions, dedupe across runs, severity floors, and a tracker create
- Launching a cloud agent from the script or the test
- `align` and `ticket` as automatic phases
