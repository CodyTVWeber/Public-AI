# Dependency-update automations

Current. Single source of rules for every dependency-update Cursor Automation (cheap run, escalation tier 2, escalation tier 3). Job prompts only name the trigger, the target repo, and the tier, and point here.

Workers: the Cursor Automation does all the work, from spin-up through the run to spin-down, in its own environment, including every check in the gate. GitHub stores the repos, branches, and PRs only. `git` and `gh` are used only for storage operations: push the `deps/` branch, open the PR, mark it ready, merge it.

Job prompt and this file disagree → this file wins. A job cannot read this file → stop and report; change nothing.

## Ladder

| Tier | Job | Model (Automations picker) | Picks up | On success | On failure |
|---|---|---|---|---|---|
| 1 | Cheap run | Composer 2.5 (Fast off) | outdated existing packages | PR `deps: <date> dependency updates` (non-draft), auto-merged | draft PR `deps: escalate-t2 <date> <reason>` |
| 2 | Escalation tier 2 | Grok 4.5 (Fast off) | draft PR titled `deps: escalate-t2` | same PR retitled `deps: <date> dependency updates`, auto-merged | same draft retitled `deps: escalate-t3 <date> <reason>` |
| 3 | Escalation tier 3 | Grok 4.7 (Fast off) | draft PR titled `deps: escalate-t3` | same PR retitled `deps: <date> dependency updates`, auto-merged | PR stays open; body `Escalation: needs Cody`; notify Cody in the run's own report; stop |

- One try per tier.
- Escalation reasons: install failure, build failure, test/check failure, merge conflict with origin/main.
- A major version is not an escalation reason. Every tier applies majors like patch/minor; all checks green → auto-merge.
- Tier 1 never fixes an escalation reason itself; it hands off. Tiers 2 and 3 fix on the same branch.

## Tier steps

### Tier 1: cheap run

1. Fetch origin/main. Read the target repo's own agent rules (repo section below).
2. Find outdated existing packages in the repo's manifests.
3. Nothing outdated (patch, minor, or major) → no PR; exit silently.
4. Apply patch, minor, and major bumps; refresh lockfile; run the repo's checks.
5. All checks pass → push `deps/YYYY-MM-DD`; open (non-draft) or update the one `deps/` PR, title `deps: <date> dependency updates`; auto-merge (Auto-merge section).
6. Any escalation reason → push the work to the one `deps/` branch; open or keep its PR as DRAFT titled `deps: escalate-t2 <date> <reason>`; write the escalation block with `Tier: t2`.

### Tier 2: escalation

1. Find the open draft `deps/` PR titled `deps: escalate-t2`. None → exit silently.
2. Read the escalation block and memory. Check out the branch; merge origin/main in if behind (no force-push).
3. Fix the reason (Updates section). Run the repo's checks.
4. All pass → `Escalation: resolved`; retitle `deps: <date> dependency updates`; auto-merge (Auto-merge section).
5. Still failing → add what was tried to the block; set `Tier: t3`; retitle draft `deps: escalate-t3 <date> <reason>`.

### Tier 3: escalation, then notify Cody

1. Find the open draft `deps/` PR titled `deps: escalate-t3`. None → exit silently.
2. Same fix steps as tier 2.
3. All pass → `Escalation: resolved`; retitle `deps: <date> dependency updates`; auto-merge (Auto-merge section).
4. Still failing → PR stays open; set body `Escalation: needs Cody` with what failed and what would unblock it; notify Cody in the run's own report (Notify Cody section). Stop.

## Pull request

- Branch `deps/YYYY-MM-DD` (America/Chicago date) from current `origin/main`.
- One open `deps/` PR per repo. Search open PRs for a branch starting `deps/`; if one exists, use it. Never open a second.
- Cheap run, open `deps/` PR already in escalation (`deps: escalate-t2`/`-t3` draft, or "needs Cody"): do not redo the failing bump; leave it for its tier.
- Cheap run, no updates (nothing outdated): no PR. Daily repos exit silently. Weekly repos: no report needed.
- PR body: table package | from | to | patch/minor/major; checks run and result; test-coverage line when the repo is THIN.
- Escalation block at top of body while escalated:
  ```
  Escalation: requested        (or: resolved | needs Cody)
  Tier: t2 | t3
  Reason: <install failure | build failure | check failure | merge conflict>
  Packages: <name from -> to>
  Failing check: <command + short output>
  Tried: <tier 1 ...; tier 2 ...>
  ```
- Draft status: a PR is a draft only while it is in escalation (`deps: escalate-t2`/`-t3`) or `Escalation: needs Cody`. Every other `deps/` PR is non-draft. When an escalation is resolved, the automation marks its own draft ready (`gh pr ready`) and auto-merges it.
- Storage operations with the agent's own `git` and `gh` only: push branch, `gh pr create` (non-draft when green), `gh pr create --draft` (escalation), `gh pr edit --title`, `gh pr edit --body`, `gh pr ready` (own draft, before merging), `gh pr merge --merge`.

## Updates

- Existing packages only. Do not add or remove a package. Do not edit the `scripts` section. If a major cannot be applied without adding or removing a package or adding an override/`resolutions` entry, do not apply that major: note it in the PR body and memory for Cody; the rest of the PR follows the normal gate.
- Patch, minor, and major bumps: batched into the one `deps/` PR.
- Semver 0.0.x bumps count as patch-level; 0.x → 1.x or a major bump is a major (still auto-merged when all checks are green).
- Majors: every tier applies them, batched into the one `deps/` PR with patch/minor. Read the changelog/migration notes and make the small code changes the bump needs. All checks green → auto-merge, majors included; the checks are the gate. Checks fail → escalation ladder.
- Lockfile consistent with its manifest: `npm ci`, `uv sync --locked`, `composer validate` must succeed. Never hand-edit a lockfile.
- Version pins in `.github/workflows/` files (`uses:`): report newer versions only; do not change those files.

## Success gate: "all checks"

- Success = every check in the repo's "All checks" list (Repos section below) passes, run by the Cursor Automation itself in its own environment: install, lint, type checks, build, tests. The gate never waits on, reads, or depends on any GitHub-side run.
- Run the list on the PR's head commit, after merging origin/main into the branch if it is behind.
- Do not weaken, skip, or delete tests or checks to get green. Do not hand-edit generated output.

## Auto-merge

- A `deps/` PR that passes all checks (Success gate) at any tier is auto-merged by the agent that made it green:
  - cheap run green → merge;
  - a tier 2 or tier 3 fix that turns all checks green → merge.
- Applies to every bump, majors included.
- How: run the repo's "All checks" list in the automation's own environment; all green → if the PR is a draft, `gh pr ready <n>` (the automation marks its own draft ready); then `gh pr merge <n> --merge`.
- Merge commit only, through the PR. No `--admin` bypass, no force, no `--no-verify`, never push main directly. GitHub refuses the merge (conflict, branch protection, missing permission) → do not work around it; leave the PR open, body `Escalation: needs Cody` with the refusal; notify Cody in the run's own report (Notify Cody section); stop.
- Any check fails → no merge; escalation ladder (Composer 2.5 → Grok 4.5 → Grok 4.7 → notify Cody).
- Never auto-merge (even if all checks are green): leave the PR open, body `Escalation: needs Cody` plus which exception; notify Cody in the run's own report:
  - the PR changes `.github/workflows/`, any CI config, or git hooks (`.husky/`, hook scripts);
  - the PR adds or changes a database migration or `supabase/`;
  - the PR changes a manifest `scripts` section, lockfile is out of step with its manifest, or a lockfile was hand-edited;
  - a thin-test note is not an exception (Thin tests).

## Thin tests

- Repo marked THIN below: add to the PR body `Needs more tests: <reason from the repo section>`. Never write tests in these jobs.
- THIN repos still auto-merge when all their checks pass (default, per Cody). The flag is information for Cody, not a merge block.

## Never

- Push to main directly, force-push, merge with `--admin` or any bypass, merge a PR that is not all-green or hits a never-auto-merge exception, delete a branch, pass `--no-verify` or skip hooks. (Merging an all-green `deps/` PR with `gh pr merge --merge` is allowed: Auto-merge section.)
- Deploy or change hosting/Pages settings.
- Edit Historical files (`YYYY-MM-DD-*`).

## Privacy

- Public repo: no private details (people's names, kids' names, employer or client names, emails, phone numbers, addresses, ticket ids, secrets) in PR, commits, or memory.
- Any repo: no secrets, tokens, credentials, NAS addresses, hostnames, IPs, hours, rates, multipliers, or margin in PR or memory.

## Memory

Holds per repo: last run date, last `deps/` PR URL, escalation tier reached and what each tier tried, majors applied or left out and why.

## Notify Cody

- When: tier 3 still failing, GitHub refuses a merge, or a never-auto-merge exception.
- How: the PR stays open with `Escalation: needs Cody` in the body, and the run's own report/summary (visible in the Cursor Automations run history) states the PR URL, what failed, and what would unblock it. No reviewer request. No Slack.
- The next cheap run leaves a "needs Cody" `deps/` PR alone (Pull request section).

## Repos

| Repo | Cadence | Manifests | Test coverage |
|---|---|---|---|
| CodyTVWeber/Wilkes-Workbench | daily | npm root `package.json` + `package-lock.json`: devDependency `public-ai-sync` | THIN: one unit test file (`deliverables/contract-1/package/scan.test.mjs`); other gates are document/contract/package checks |
| CodyTVWeber/WeberFamily | daily | npm `_System/value-scorer/tools`, `_System/value-scorer/placement` (`yaml`); Public-AI pin `_System/Scripts/habitica-todos/morning-brief/public-ai.sha` | PLENTY |
| CodyTVWeber/Private-AI | weekly Wed | npm `tools/habitica-todos`; uv `localvoice/pyproject.toml` + `uv.lock` | PLENTY |
| CodyTVWeber/NothingHiddenMinistryChildTheme | weekly Wed | Composer root `composer.json` + `composer.lock`: `public-ai/installer` | THIN: one PHP test script (`mu-plugins/tests/run.php`) covers security-hardening helpers; child theme and WooCommerce templates untested |
| CodyTVWeber/tech-learning | weekly Wed | npm `tools/homeschool` (`@playwright/test`); pip `tools/anki/requirements.txt` (`genanki`) | THIN: 2 Playwright spec files (~18 tests) for ~31 HTML pages; tools/anki has no tests |

### Wilkes-Workbench

- Follow repo `AGENTS.md` and `rules/`.
- `public-ai-sync` bump: `npm install --save-dev public-ai-sync@<latest 0.0.x>`; then `npm ci` and `npm run public-ai:sync`. Include changed tracked synced files. Do not change the `publicAiSync` config block.
- All checks (run by the automation in its own environment):
  1. `npm ci` (lockfile consistent)
  2. `node docs/assets/check-contracts.js`
  3. `node docs/assets/check-dry.js`
  4. `node docs/app/check-catalog.js`
  5. `node docs/assets/check-data.js`
  6. `node docs/assets/check-wb-data.js`
  7. `node deliverables/contract-1/check-c1.mjs`
  8. `npm run check:md-docs`
  9. `npm run c1:package:test`
  10. `npm run c1:package` (links OK, sensitive scan no unexpected hits)
  11. any other check AGENTS.md names
- Client-facing output: no hours, rates, multipliers, margin, IPs, hostnames, usernames, secrets.

### WeberFamily

- Follow repo `agents.md`, `AI_INSTRUCTIONS.md`, and rules.
- The dated family log folder (do not change) (`pptxgenjs`); note outdated packages in memory only.
- Public-AI pin `public-ai.sha`: moving it forward is a sync update; batch with the other bumps only when the morning-brief pin test passes.
- Bump with `npm install <pkg>@<ver>` in the manifest's folder.
- All checks (run by the automation in its own environment):
  1. each touched npm folder `_System/value-scorer/tools`, `_System/value-scorer/placement`: `npm ci && npm test`
  2. `_System/Scripts/habitica-todos` tests; if the pin moved, also `engine/test/morning-brief-pin.test.mjs`
  3. `bash scripts/clean-code/pre-push-gate.sh origin/main` (size gate)
  4. `bash scripts/clean-code/code-quality-check.sh --changed origin/main`
  5. `bash scripts/clean-code/lint-docs.sh origin/main`
  6. any check the repo's agent files name
- Family repo: no family personal details in PR or memory.

### Private-AI

- Follow repo `AGENTS.md` and rules.
- npm: `npm outdated` in `tools/habitica-todos`; bump with `npm install <pkg>@<ver>`.
- Python: `uv lock --upgrade-package <pkg>` in `localvoice`. uv unavailable → find versions with `pip index versions`, report; do not hand-edit `uv.lock`.
- Do not edit the `requires-python` range.
- All checks (run by the automation in its own environment):
  1. `tools/habitica-todos`: `npm ci && npm test`
  2. `localvoice`: `uv sync --locked`
  3. `localvoice`: `uv run pytest`
  4. `localvoice`: `uv run ruff check`
  5. `bash scripts/check-privacy.sh`
  6. `bash scripts/clean-code/pre-push-gate.sh origin/main` (size gate)
  7. `bash scripts/clean-code/code-quality-check.sh --changed origin/main`
  8. `bash scripts/clean-code/lint-docs.sh origin/main`
  9. any check AGENTS.md names

### NothingHiddenMinistryChildTheme

- Follow repo `AGENTS.md` (pointer to `docs/agents/AGENTS.md`) and rules.
- Bump with `composer update public-ai/installer --with-dependencies`, or `composer require --dev public-ai/installer:^<ver>` if the constraint must move. Do not edit composer `scripts`.
- All checks (run by the automation in its own environment):
  1. `composer validate`
  2. `composer install --no-interaction --prefer-dist` (also runs `scripts/public-ai-install.sh`, which expected to put the Public-AI pack's check scripts in the working tree; not verified. A missing script → that check fails → escalation)
  3. `find child-theme mu-plugins -name '*.php' -print0 | xargs -0 -n1 php -l`
  4. `php mu-plugins/tests/run.php`
  5. `repo/setup-repo/assets/scripts/pre-push-gate.sh origin/main` (branch size)
  6. `repo/setup-repo/assets/scripts/code-quality-check.sh --changed origin/main`
  7. `shared/lint-docs.sh origin/main`
  8. `shared/check-db-outcome.sh origin/main`
  9. any check the agents doc names
- Never touch PROD.

### tech-learning

- Follow repo `AGENTS.md`.
- npm: `npm install --save-dev <pkg>@<ver>` in `tools/homeschool`. pip: update the pinned version in `requirements.txt`.
- All checks (run by the automation in its own environment):
  1. `pip install -r tools/anki/requirements.txt` then `python3 tools/anki/build_decks.py`
  2. `python3 tools/homeschool/build_assets.py --check`
  3. generated files not stale: `git status --porcelain -- . ":(exclude)*.apkg"` is empty; deck note counts = `homeschool/decks/catalog.json`
  4. `python3 tools/homeschool/check_privacy.py`
  5. `cd tools/homeschool && npm ci && npx playwright install chromium && npx playwright test`
  6. any check AGENTS.md names
- Public repo: privacy section applies.
