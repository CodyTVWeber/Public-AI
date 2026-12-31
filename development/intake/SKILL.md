---
name: intake
description: Front door of the board. Any source in (pasted text, a file, a monitor final report, discover draft cards) → triage (dedupe against the board, classify, rank) → read-back → explicit yes → request. A sub-intake signal (error log, bug form, CI failure) becomes a dated issue routed to plan or align. Use for /intake, "triage these", a bug report, complaints, new errors, or any source that should enter the factory.
argument-hint: "[sub-intake | triage] [input or path]"
---

# Intake

One layer in front of `request` and align. Intakes are messy. `request` cleans them into one actionable request. Two paths:

| Source | Path |
|---|---|
| Text, file, `monitor` final report, `discover` cards (a person is here) | **Triage**: [references/triage.md](references/triage.md). Dedupe, classify, rank, read-back, explicit yes, then `request`, then align |
| Sub-intake signal (log, bug form, CI) | Signal steps below. Writes one dated issue and routes. Does not ask a person. Bug recreate and greenfield mocks belong to [`align`](../plan/align/align.md) |

## Signal steps

1. Run the sub-intake. Empty stdout → stop.
2. `scripts/check-signal.mjs` on each object. Exit 1 → drop that line.
3. `scripts/write-issue.mjs --signal F --date YYYY-MM-DD --dir docs/intake`. One issue, one file. Do not edit it. A correction is a new dated file. Bug template lives under align.
4. `scripts/route-issue.mjs`. Ready writeup (and greenfield mock when required) → spawn `plan-implement-review` with phases `plan,implement,review`. Else → spawn `align`. Align owns recreate and mocks ([bug-repro](../../shared/bug-repro.md))

## Contract

[references/sub-intake.md](references/sub-intake.md)

## Scripts

| Script | Use |
|---|---|
| `scripts/check-signal.mjs` | Accept or reject one signal; optional `--seen` fingerprint dedupe |
| `scripts/intake-push.mjs` | Verify HMAC and append raw event to the push spool |
| `scripts/intake-pull.mjs` | Run a sub-intake with a cursor, drain the spool, emit only newer items |
| `scripts/write-issue.mjs` | Dated issue from a signal; `kind` bug uses align's bug template |
| `scripts/route-issue.mjs` | `plan` or `align`; bugs via align `check-bug-writeup.sh --ready`; greenfield mock via align `check-mock.mjs` |
| `scripts/check-triage.sh <triage.md>` | Card ids, class, levels, ranks 1..n, duplicates rank `-`, `Confirmed by:`; JSON `{ok, cards, errors[]}`; exit 0, 1, 2 |
