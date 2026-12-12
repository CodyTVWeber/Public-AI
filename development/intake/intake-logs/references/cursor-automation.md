# Fix-from-logs automation

Current. Role: find production log issues since the last run; fix the cause beneath each signature; one signature, one PR. Shared: [automations](../../../../shared/automations.md). No Ladder: runs on Grok 4.7 (Fast off) because diagnosis is the work.

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Config

Job key `fix_from_logs`, read through [Config](../../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `log_sources`, `simple_fix`, `complex`, `ticket`, `since_hours`, `warn_threshold`, `flow_check`, `gate_checks`; top-level `production_read`, `risk_file`, `protected_paths`, `checks`, `owner_ref`.

- `log_sources` are opaque refs with a kind. The ref names a source; how access is granted lives outside the repo. Credentials are never written into the config, a ticket, a PR, memory, or a report.
- `production_read` false → report `no access`; change nothing.

- Production logs give a head start: read them first. Missing or not allowed → report `no access`; change nothing. Never stop to ask.
- Production is read-only: no SQL apply, deploy, environment-variable change, or function invoke.

## Window

- `since` = end time of the last successful run (Memory). Missing → the last `since_hours` hours (default 24).
- Qualify only from rows and lines at or after `since`. After a signature qualifies, look further back for counts, first seen, matching stacks, related sync or cron failures, and the commit or PR that touched it. Older-only signatures never open a PR.

## Signatures

A signature is one root cause: same message and stack, ignoring ids and timestamps. Qualifies when:

- error level at least once in the window; or
- a sync run or cron job failed in the window; or
- warn level 3 or more times in the window.

One-off warnings (fewer than 3) are listed in the report, not fixed.

Skip a signature when an open PR or a commit on main addresses it; say which. It returned after that merge → new issue. Re-attempt deferred signatures first, then new ones.

## Simple or complex

| Kind | When | Action |
|---|---|---|
| Simple | One signature, cause found in one module, reproduced by a test, risk tier Low, no protected path | Fix it directly in a PR (Per signature) |
| Complex | Cannot reproduce; cause spans modules; protected path; risk above Low; needs a product decision | Draft a potential fix, open a ticket, no PR (Complex path) |

## Per signature

1. Reproduce. Failing test, or local repro, showing the user-facing or business failure, failing on main for the same reason production fails. Cannot reproduce → complex; say what was tried and what is missing; do not guess-fix.
2. Plan. Scope is that one signature. Name in-window count, older count, source, risk tier. Out of scope: other signatures, deploys, production writes.
3. Implement. Fix the cause. Never hide it with a broader catch, lower log level, changed message, deleted assertion, or retries alone (unless root cause is truly transient and the plan names why). Tests match the diff: logic → unit tests plus changed-line coverage bar; screen → DOM tests; clicked flow → the repo's flow-level regression. Name any skipped layer and why.
4. Review read-only. Approve only when the signature is fixed and skipped layers are justified.
5. Gate. Flow-level regression when the change has a clicked flow; otherwise lint, unit tests, changed-line coverage, production build.
6. Push the branch `fix/<slug>` only after review approves and the gate passes. One branch from `origin/main` per signature.
7. Watch the PR until green with no unresolved human threads. At most 2 watch fix rounds. No merge during watch.

Method: the `plan-implement-review-watch` chain and its phase skills, from Public-AI.

## Complex path

- Draft a potential fix: cause, files, the change in prose or a diff, tests to add, risk. Commit nothing; open no PR.
- Open one ticket per signature in the repo's ticketing system, assigned to `owner_ref`. System and target: `ticket.system`, `ticket.target`. `complex: report`, or no `ticket` → no ticket; list the signature and its draft fix in the run report.
- Ticket body: signature, in-window and older counts, source, the draft fix, why it is complex. No secrets, no customer data. One open ticket per signature; one exists → add evidence to it.
- Credentials are never written into a ticket, PR, memory, or report.

## Merge

Merge only when: watch stopped green, the PR's highest tier is Low, the bot that wrote the PR merges, and no protected path is touched. Everything else is Hold.

## Monitor

After a Low merge, monitor the next production run of the same source, read-only. Good only when the signature is gone and the job's success signal remains. Otherwise open a revert PR, never merge it, `Needs Cody`.

## Memory

Window used, deferred signatures, signatures that returned after a fix. The next run passes that window's end as `since`.

## Report

End with a table: signature, in-window count, older count, source, action (skipped PR, opened PR, merged, revert opened, deferred), test layers run, review verdict, watch state.

Skills: this job runs `plan-implement-review-watch` per signature, then `monitor` ([chains](../../../chains/plan-implement-review-watch/), [monitor](../../../ship/monitor/SKILL.md)); signal intake follows [intake-logs](../SKILL.md).
