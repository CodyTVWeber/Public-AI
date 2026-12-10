# Health-sweep automation

Current. Role: run the full suite and fix-red checks on the target repo; fix every failure until they exit 0. Shared: [cursor-automations](../../../../shared/cursor-automations.md) (workers, Ladder, PR, merge classes, never, privacy, naming, model policy). Reporting red is not done.

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Run

1. Fetch `origin/main`; branch `sweep/fix-<slug>`; title `sweep: fix <why>`. Install hooks if the clone has none.
2. Run the repo's full suite command (never its fast variant). Its verdict stands. Fix every failure until it exits 0.
   - A tool the test requires and the machine lacks → machine fix: install, rerun.
   - A wrong assertion or product bug → code fix. Never skip a failing test.
3. Run the repo's fix-red checks (`docs/automation.md` section `sweep`; Public-AI's in the Public-AI section) (copies drift, catalog, model tiers, clean-code script errors over tracked code and docs). Fix every red result and every script error until all pass. Warnings are not this job; the clean-code job ([clean-code](../../../../engineering/clean-code/references/cursor-automation.md)) owns them.
4. One PR holds suite and check fixes. Body names what was red and what holds now.
5. Before push: the repo's range quality check, doc lint when a doc changed, copies check when a listed pair changed, the fix-red checks, the full suite again.
6. Green or no checks → `gh pr merge --merge`. Pending at run end → leave open.

Nothing red: no PR. Duplication is never fixed here; the clean-code job owns it.

## Memory

Last PR URL, suite result, failures not fixed.
## Repos

Full-suite command, fix-red checks, pre-push commands, cadence: the target repo's `docs/automation.md`, section `sweep`.

## Public-AI

- Full suite: `repo/run-all.sh` (never `--fast`).
- Fix-red checks: `repo/setup-repo/scripts/check-copies.sh`, `shared/check-skill-catalog.sh`, `shared/check-model-tiers.sh`, `repo/setup-repo/assets/scripts/code-quality-check.sh --all-lines` over tracked `*.sh`, `*.mjs`, `*.js`, `*.md` (errors only).
- Pre-push: `code-quality-check.sh --range origin/main..HEAD`, `shared/lint-docs.sh origin/main` when a doc changed, then the fix-red checks and the full suite again.
- Install hooks with `repo/install-hooks.sh` when the clone has none.
