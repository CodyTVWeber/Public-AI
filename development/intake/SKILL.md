---
name: intake
description: Admit intake signals (tiers push → pull → parse → AI fallback) ending at `.ai/intake/signals.jsonl`. Ranking and create belong to request. Bug recreate and greenfield mocks belong to align. Use for /intake, a bug report, errors, or any machine signal that should enter the factory.
argument-hint: "[sub-intake] [input or path]"
---

# Intake

Boundary: [Flow](../chains/README.md#flow). Ends at `.ai/intake/signals.jsonl`. [`request`](../request/request.md) owns triage and create. [`align`](../plan/align/align.md) owns bug recreate and greenfield mocks ([bug-repro](../../shared/bug-repro.md)).

| Source | Path |
|---|---|
| Text, file, report, `discover` cards (a person is here) | Hand to [`request`](../request/request.md) (triage + create) |
| Sub-intake signal (log, bug form, CI) | Signal steps below → admitted signal |

## Signal steps

1. Run the sub-intake. Empty stdout → stop.
2. `scripts/check-signal.mjs` on each object. Exit 1 → drop that line.
3. Append the admitted signal to `.ai/intake/signals.jsonl`. Stop. Full chain starts at `request`.

## Contract

[references/sub-intake.md](references/sub-intake.md)

## Scripts

| Script | Use |
|---|---|
| `scripts/check-signal.mjs` | Accept or reject one signal |
| `scripts/intake-push.mjs` | Verify HMAC and append raw event to the push spool |
| `scripts/intake-pull.mjs` | Run a sub-intake with a cursor, drain the spool, emit only newer items |
