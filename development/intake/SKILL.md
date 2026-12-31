---
name: intake
description: Collect a source into one validated signal on `.ai/intake/signals.jsonl`. Use for /intake, a bug report, a log, a failed check, or any source that should enter the factory.
argument-hint: "[sub-intake | triage] [input or path]"
---

# Intake

Intake ends when one validated, deduplicated signal is on `.ai/intake/signals.jsonl`. `request` reads that queue. Intake does not triage, rank, plan, write tracker issues, or route to stages.

| Source | Path |
|---|---|
| Text, file, `monitor` final report, `discover` cards | Emit a `tier: ai` signal (`payload.why_no_script` required), then `check-signal` |
| Sub-intake signal (log, bug form, CI) | Run the sub-intake. Empty stdout → stop. The script already appended the queue |

## Signal steps

1. Run the sub-intake, or map messy input to one signal object.
2. `scripts/check-signal.mjs` on each object. Exit 1 → drop that line. Admit appends `.ai/intake/signals.jsonl`.
3. Stop. `request` reads the queue.

## Contract

[references/sub-intake.md](references/sub-intake.md)

## Scripts

| Script | Use |
|---|---|
| `signal.mjs` | Build, `validate`, `append` one signal; fingerprint dedupe updates the queue line |
| `scripts/check-signal.mjs` | Accept or reject one signal and append the queue |
| `scripts/intake-push.mjs` | Verify HMAC and append raw event to the push spool |
| `scripts/intake-pull.mjs` | Run a sub-intake with a cursor, drain the spool, append newer items |
| `scripts/write-issue.mjs` | Dated issue from a signal; unused by `request` |
| `scripts/route-issue.mjs` | `plan`, `align`, or blocked; unused by `request` |
| `scripts/check-bug-writeup.sh` | Writeup headings, Evidence, Recreate; `--ready` before plan |
| `scripts/check-mock.mjs` | Three files, external css and js, 80-line cap |
| `scripts/check-triage.sh <triage.md>` | Card ids, class, levels, ranks 1..n, duplicates rank `-`, `Confirmed by:`; JSON `{ok, cards, errors[]}`; exit 0, 1, 2 |
