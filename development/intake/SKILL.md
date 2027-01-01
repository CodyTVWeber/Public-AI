---
name: intake
description: Admit intake signals (tiers push → pull → parse → AI fallback) ending at `.ai/intake/signals.jsonl`. Ranking and create belong to request. Bug recreate and greenfield mocks belong to align. Use for /intake, a bug report, errors, or any machine signal that should enter the factory.
argument-hint: "[sub-intake] [input or path]"
---

# Intake

Boundary: [Flow](../chains/README.md#flow). Ends at `.ai/intake/signals.jsonl`. [`request`](../request/request.md) owns triage and create. [`align`](../plan/align/align.md) owns bug recreate and greenfield mocks ([bug-repro](../../shared/bug-repro.md)). Intake does not triage, rank, plan, write tracker issues, or route to stages. Admit/validate depth is unchanged by [tier-depth](../../shared/tier-depth.md) (same at every depth).

| Source | Path |
|---|---|
| Text, file, report (a person is here) | Hand to [`request`](../request/request.md) (triage + create) |
| `discover` cards, RFP file, sub-intake (log, bug form, CI, vuln, perf, deps, clean-code, repo-issues digest) | Their emit script appends `.ai/intake/signals.jsonl`; then `request` |

## Signal steps

1. Run the sub-intake. Empty stdout → stop.
2. `scripts/check-signal.mjs` on each object. Exit 1 → drop that line. Admit appends `.ai/intake/signals.jsonl`.
3. Stop. Full chain starts at `request`.

## Contract

[references/sub-intake.md](references/sub-intake.md)

## Scripts

| Script | Use |
|---|---|
| `signal.mjs` | Build, `validate`, `append` one signal; fingerprint dedupe updates the queue line |
| `change-request.mjs` | `isChangeRequest` / `emitChangeRequest` (and CLI) for personal sources; appends via `signal.mjs` |
| `emit.mjs` | Shared emit helpers: CLI args, JSON object, queue append |
| `emit-findings.mjs` | Append one signal per JSON line from a detector |
| `scripts/check-signal.mjs` | Accept or reject one signal and append the queue |
| `scripts/intake-push.mjs` | Verify HMAC and append raw event to the push spool |
| `scripts/intake-webhook.mjs` | HTTP front for `intake-push` (`POST /intake/push?source=NAME`) |
| `scripts/intake-pull.mjs` | Run a sub-intake with a cursor, drain the spool, append newer items |
| `scripts/intake-run.mjs` | Config-driven runner: pull (or check-signal) each listed source onto the queue |
