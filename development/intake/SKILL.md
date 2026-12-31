---
name: intake
description: Admit a sub-intake signal (error log, bug form, CI failure). Writes a dated issue and routes to plan or align. Messy human sources and ranking belong to request. Bug recreate and greenfield mocks belong to align. Use for /intake, a bug report, new errors, or any machine signal that should enter the factory.
argument-hint: "[sub-intake] [input or path]"
---

# Intake

Admit and normalize a signal. Ranking, approval, and the tracker request live in [`request`](../request/request.md). Bug recreate and greenfield mocks live in [`align`](../plan/align/align.md).

| Source | Path |
|---|---|
| Text, file, `monitor` final report, `discover` cards (a person is here) | Hand to [`request`](../request/request.md) (triage + create) |
| Sub-intake signal (log, bug form, CI) | Signal steps below. Writes one dated issue and routes. Does not ask a person |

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
