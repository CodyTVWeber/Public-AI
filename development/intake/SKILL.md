---
name: intake
description: Admit intake signals (tiers push → pull → parse → AI fallback) ending at `.ai/intake/signals.jsonl`. Full chain starts at request. Use for /intake, "triage these", a bug report, complaints, errors, or any source that should enter the factory.
argument-hint: "[sub-intake | triage] [input or path]"
---

# Intake

Boundary: [Flow](../chains/README.md#flow). Ends at `.ai/intake/signals.jsonl`. `request` starts the full chain. Two paths:

| Source | Path |
|---|---|
| Text, file, report, `discover` cards (a person is here) | **Triage**: [references/triage.md](references/triage.md). Feeds `request` |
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
| `scripts/check-triage.sh <triage.md>` | Card ids, class, levels, ranks 1..n, duplicates rank `-`, `Confirmed by:`; JSON `{ok, cards, errors[]}`; exit 0, 1, 2 |
