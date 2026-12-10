# Health-sweep automation

Current. Role: run the full suite and fix-red checks on the target repo; fix every failure until they exit 0. Shared: [automations](../../../../shared/automations.md) (workers, Ladder, PR, merge classes, never, privacy, naming, model policy). Reporting red is not done.

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Run

1. Fetch `origin/main`; branch `sweep/fix-<slug>`; title `sweep: fix <why>`. Install hooks if the clone has none.
2. Run the check named by `suite_check` (never a fast variant). Its verdict stands. Fix every failure until it exits 0.
   - A tool the test requires and the machine lacks → machine fix: install, rerun.
   - A wrong assertion or product bug → code fix. Never skip a failing test.
3. Run the repo's fix-red checks (`fix_red_checks` in the config) (copies drift, catalog, model tiers, clean-code script errors over tracked code and docs). Fix every red result and every script error until all pass. Warnings are not this job; the clean-code job ([clean-code](../../../../engineering/clean-code/references/cursor-automation.md)) owns them.
4. One PR holds suite and check fixes. Body names what was red and what holds now.
5. Before push: the repo's range quality check, doc lint when a doc changed, copies check when a listed pair changed, the fix-red checks, the full suite again.
6. Green or no checks → `gh pr merge --merge`. Pending at run end → leave open.

Nothing red: no PR. Duplication is never fixed here; the clean-code job owns it.

## Memory

Last PR URL, suite result, failures not fixed.
## Config

Job key `health_sweep`, read through [Config](../../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `suite_check`, `fix_red_checks`; top-level `checks`, `protected_paths`.

- `mode: report`: run the suite and checks, list what is red, change nothing. `auto_merge` false → the PR stays open.
- Install hooks (`repo/install-hooks.sh`) when the clone has none.
