# Dependency-update automations

Current. Single source of rules for every dependency-update Cursor Automation: one automation per repo, and the whole ladder runs inside that one run. Job prompts only name the trigger, the target repo, and the ladder, and point here.

Shared workers, ladder shape, PR storage, notify how: [automations](../../../../shared/automations.md). This file wins on the dependency-update job. Unreadable shared file or this file → stop; change nothing.

Storage operations: push the `deps/` branch, open the PR, mark it ready, merge it.

## Ladder (inside one run) {#ladder}

Tiers, model IDs, fallback, trigger: [automations](../../../../shared/automations.md#ladder). Dependency-update specifics:

- Tier 1 success: PR `deps: <date> dependency updates`, auto-merged.
- Tier 2 and 3 return to the parent; the parent re-runs all checks → auto-merge.
- Tier 3 not going well: PR open, non-draft, body `Escalation: needs Cody`; notify Cody in the run report; stop.
- Escalation reasons: install failure, build failure, test/check failure, merge conflict with origin/main.
- A major version is not an escalation reason. Every tier applies majors like patch/minor; all checks green → auto-merge.
- Subagents commit and push to the same `deps/` branch only; they never open, merge, or close a PR.

## Run steps

### Tier 1: the automation itself

1. Fetch origin/main. Validate the config (Config section); read the repo's `rules`.
2. Find outdated existing packages in the repo's manifests.
3. Nothing outdated (patch, minor, or major) → no PR; exit silently.
4. Apply patch, minor, and major bumps on `deps/YYYY-MM-DD`; refresh lockfile; run the repo's checks.
5. All checks pass → push; open (non-draft) or update the one `deps/` PR, title `deps: <date> dependency updates`; auto-merge (Auto-merge section).
6. Not going well (Ladder trigger) → push the work to the one `deps/` branch; open or update its PR (non-draft); write the escalation block; launch the tier 2 subagent (Handoff).

### Tier 2 and tier 3: subagents

1. The parent launches one subagent and names its model: tier 2 `grok-4.5[fast=false]`, tier 3 `grok-4.7[fast=false]`. Foreground or background; wait for its result.
2. The subagent checks out the branch; merges origin/main in if behind (no force-push); fixes the reason (Updates section); runs the repo's checks.
3. The subagent returns: checks run and result, what it changed, what it tried, and which model it ran on.
4. Parent re-runs the repo's "All checks" list on the branch head itself. All pass → `Escalation: resolved`; auto-merge (Auto-merge section). A subagent's own "green" is not enough.
5. Tier 2 not going well → update the escalation block; launch the tier 3 subagent.
6. Tier 3 not going well → PR stays open, non-draft; body `Escalation: needs Cody` with what failed and what would unblock it; notify Cody in the run report (Notify Cody section). Stop.

### Handoff to a subagent

Include in the subagent prompt:
- this rules file path: `CodyTVWeber/Public-AI` `development/ship/update-dependencies/references/cursor-automation.md`, shared `shared/automations.md`, and the target repo;
- branch `deps/YYYY-MM-DD` and PR number;
- failing checks: command + short output;
- what each earlier tier tried;
- limits: commit and push to that branch only; no PR open/merge/close; no force-push; never push main; do not weaken or skip checks.

## Pull request

- Branch `deps/YYYY-MM-DD` (date in the config's `timezone`) from current `origin/main`.
- One open `deps/` PR per repo. Search open PRs for a branch starting `deps/`; if one exists, use it. Never open a second.
- Open `deps/` PR with `Escalation: needs Cody` in its body: do not redo the failing bump and do not start a new ladder on it; report that it is still waiting on Cody.
- No updates (nothing outdated): no PR. Daily repos exit silently. Weekly repos: no report needed.
- PR body: table package | from | to | patch/minor/major; checks run and result; the thin-tests line when `coverage` is `thin`.
- Escalation block at top of body while escalated (kept across tiers in the same run):
  ```
  Escalation: subagent tier 2 | subagent tier 3   (or: resolved | needs Cody)
  Launched model: <model ID> → ran on: <model reported>
  Reason: <install failure | build failure | check failure | merge conflict>
  Packages: <name from -> to>
  Failing check: <command + short output>
  Tried: <tier 1 ...; tier 2 ...>
  ```
- Draft status: `deps/` PRs are opened non-draft, including when escalated or `Escalation: needs Cody`. If a PR is a draft (older run), the parent marks its own draft ready (`gh pr ready`) before merging.
- Storage operations with the parent's own `git` and `gh` only: push branch, `gh pr create` (non-draft), `gh pr edit --title`, `gh pr edit --body`, `gh pr ready` (own draft, before merging), `gh pr merge --merge`.

## Updates

- Policy: attempt patch, minor, and major bumps alike. Tests, lint, and clean-code checks gate them. The config's `levels.patch` and `levels.minor` may be switched off. `levels.major` is fixed true by the schema, so no repo can skip majors. `ignore` may leave out one named package at patch or minor, never a major and never a whole level.
- `ecosystems` lists where each manifest lives. `ignore` names packages left alone at patch or minor (the listed levels, or both when omitted). Majors are never ignored. `pins` names packages held at a version. Neither is bumped past its entry.
- `mode: report`: put the outdated table in the run report; change nothing; open no PR.
- Existing packages only. Do not add or remove a package. Do not edit the `scripts` section. If a major cannot be applied without adding or removing a package or adding an override/`resolutions` entry, do not apply that major: note it in the PR body and memory for Cody; the rest of the PR follows the normal gate.
- Patch, minor, and major bumps: batched into the one `deps/` PR.
- Semver 0.0.x bumps count as patch-level; 0.x → 1.x or a major bump is a major (still auto-merged when all checks are green).
- Majors: every tier applies them, batched into the one `deps/` PR with patch/minor. Read the changelog/migration notes and make the small code changes the bump needs. All checks green → auto-merge, majors included; the checks are the gate. Checks fail → escalation ladder.
- Lockfile consistent with its manifest: `npm ci`, `uv sync --locked`, `composer validate` must succeed. Never hand-edit a lockfile.
- Platform pins that already exist (for example `@rolldown/binding-*`, `lightningcss-*`, `@rollup/rollup-*`) move only to the version the parent package requires. Never add a pin.
- Never touch cloud-function dependency imports, migrations, workflows, hooks, or database scripts.
- Version pins in `.github/workflows/` files (`uses:`): report newer versions only; do not change those files.

## Security first (npm repos)

- When `security_first` is true: run `npm audit` (all severities, production and development) before `npm outdated`. Fix every vulnerable package that a bump of an already-listed package, or a lockfile refresh, can fix; those bumps go in the `deps/` PR.
- A fix that needs a new package or an `overrides` entry: not in the `deps/` PR. Open a separate PR `Security: <pkg> <advisory>`, body `Needs Cody`, never merged by the job. One PR per advisory; one open → use it. Body: advisory, severity, path in the tree, why a bump cannot fix it, what to test.
- No fix exists: name the advisory in the report. Never downgrade to dodge it.
- Other ecosystems: the ecosystem's own audit command, when one exists.

## Resolution by level

| Level | Action |
|---|---|
| patch | Bump; lockfile refresh; all checks |
| minor | Bump; lockfile refresh; all checks |
| major | Read the changelog and migration notes; make the small code change the bump needs; all checks |

Testing and linting are inside "all checks" (Success gate section).

## Success gate: "all checks"

- Success = every check named in `gate_checks` (resolved from the config's `checks`) exits 0, run by the Cursor Automation (parent or its subagent) in its own environment: install, lint, type checks, build, tests, and the repo's clean-code check ([clean-code](../../../../engineering/clean-code/SKILL.md)). The gate never waits on, reads, or depends on any GitHub-side run.
- Run the checks in the listed order on the PR's head commit, after merging origin/main into the branch if it is behind.
- Do not weaken, skip, or delete tests or checks to get green. Do not hand-edit generated output.

## Auto-merge

- A `deps/` PR that passes all checks (Success gate) at any tier is auto-merged by the parent when `auto_merge` is true; `false` → leave it open and ready, say so in the report:
  - parent (Composer 2.5) green → merge;
  - a tier 2 or tier 3 subagent fix that the parent confirms turns all checks green → parent merges.
- Applies to every bump, majors included.
- How: the parent runs the repo's "All checks" list in its own environment; all green → if the PR is a draft, `gh pr ready <n>` (the automation marks its own draft ready); then `gh pr merge <n> --merge`.
- Merge commit only, through the PR. No `--admin` bypass, no force, no `--no-verify`, never push main directly. GitHub refuses the merge (conflict, branch protection, missing permission) → do not work around it; leave the PR open, non-draft, body `Escalation: needs Cody` with the refusal; notify Cody in the run's own report (Notify Cody section); stop.
- Any check fails → no merge; escalation ladder inside the run (Composer 2.5 → Grok 4.5 subagent → Grok 4.7 subagent → notify Cody).
- Never auto-merge (even if all checks are green): leave the PR open, non-draft, body `Escalation: needs Cody` plus which exception; notify Cody in the run's own report:
  - the PR changes `.github/workflows/`, any CI config, or git hooks (`.husky/`, hook scripts);
  - the PR adds or changes a database migration, or touches a database or cloud-function folder;
  - the PR changes a manifest `scripts` section, lockfile is out of step with its manifest, or a lockfile was hand-edited;
  - a thin-test note is not an exception (Thin tests).

## Thin tests

- `coverage: thin`: add to the PR body `Needs more tests`. Never write tests in these jobs.
- Thin repos still auto-merge when `auto_merge` is true and all gate checks pass. The flag is information for the owner, not a merge block.

## Never

Shared `Never` applies. Also: merge a `deps/` PR that is not all-green or hits a never-auto-merge exception (an all-green `deps/` PR merges with `gh pr merge --merge`: Auto-merge section); change hosting or Pages settings.

## Memory

Holds per repo (plus shared Memory): last run date, last `deps/` PR URL, escalation tier reached and what each tier tried, which model each subagent ran on, majors applied or left out and why.

## Notify Cody

- When: the tier 3 subagent is not going well, a subagent fallback leaves no higher tier, GitHub refuses a merge, or a never-auto-merge exception.
- Marker: PR stays open, non-draft, body `Escalation: needs Cody`. How: [automations](../../../../shared/automations.md).
- The next run leaves a "needs Cody" `deps/` PR alone (Pull request section).
## Config

Job key `deps`, read through [Config](../../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `levels`, `ecosystems`, `ignore`, `pins`, `gate_checks`, `security_first`, `coverage`; top-level `timezone`, `protected_paths`, `checks`.
