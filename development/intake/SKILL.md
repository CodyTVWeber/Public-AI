---
name: intake
description: Admit a sub-intake signal (error log, bug form, CI failure, repo-issues digest). Writes a dated issue, recreates it, and routes to plan or align. Messy human sources and ranking belong to request. Use for /intake, a bug report, new errors, or any machine signal that should enter the factory.
argument-hint: "[sub-intake] [input or path]"
---

# Intake

Admit and normalize a signal. Ranking, approval, and the tracker request live in [`request`](../request/request.md).

| Source | Path |
|---|---|
| Text, file, `monitor` final report, `discover` cards (a person is here) | Hand to [`request`](../request/request.md) (triage + create) |
| Sub-intake signal (log, bug form, CI, repo-issues digest) | Signal steps below. Writes one dated issue, recreates it, routes. Does not ask a person |

## Signal steps

1. Run the sub-intake. Empty stdout → stop.
2. `scripts/check-signal.mjs` on each object. Exit 1 → drop that line.
3. `scripts/write-issue.mjs --signal F --date YYYY-MM-DD --dir docs/intake`. One issue, one file. Do not edit it. A correction is a new dated file.
4. Recreate. `kind` bug → fill the writeup ([template](assets/templates/bug.md), [bug-repro](../../shared/bug-repro.md)). Sibling `docs/intake/<stem>/repro.sh` (or `repro.md`). UI screenshot or video: tracker attachment, else hold for the plan PR. `scripts/check-bug-writeup.sh --ready` exits 0 → Recreate `possible`. Else `needs-context`. Feature: fill Expected, Actual, Desired, Should happen, Did happen.
5. Greenfield (`kind` feature, or `greenfield: yes`): write `index.html`, `app.css`, and `app.js` in the sibling folder of the issue file. One surface, the area named in the title. No `<style` block. No second copy of a rule or function. `scripts/check-mock.mjs` must exit 0 before a route.
6. `scripts/route-issue.mjs`. `plan` → spawn `plan-implement-review` with phases `plan,implement,review` and this issue. `align` → spawn `align` with this issue. Exit 3 → the mock is missing; stay on step 5.

## Contract

[references/sub-intake.md](references/sub-intake.md)

## Scripts

| Script | Use |
|---|---|
| `scripts/check-signal.mjs` | Accept or reject one signal; optional `--seen` fingerprint dedupe |
| `scripts/intake-push.mjs` | Verify HMAC and append raw event to the push spool |
| `scripts/intake-pull.mjs` | Run a sub-intake with a cursor, drain the spool, emit only newer items |
| `scripts/write-issue.mjs` | Dated issue from a signal; `kind` bug uses the bug template |
| `scripts/route-issue.mjs` | `plan`, `align`, or blocked; bugs via `check-bug-writeup.sh --ready` |
| `scripts/check-bug-writeup.sh` | Writeup headings, Evidence, Recreate; `--ready` before plan |
| `scripts/check-mock.mjs` | Three files, external css and js, 80-line cap |
