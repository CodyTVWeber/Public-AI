# Automations

Current. Shared by every scheduled or triggered agent automation. Job file: `<skill>/references/cursor-automation.md`, in the domain skill that owns the work. That file links here and does not restate this. Placement: [skills-tree](skills-tree.md).

Job prompt vs the job file → the job file wins. Unreadable job file or this file → stop; change nothing.

## Workers

The automation (the parent) and the subagents it launches do all the work, from spin-up through the run to spin-down, in their own environment, including every check in the gate. GitHub stores the repos, branches, and PRs only. `git` and `gh` are used only for storage operations the job file names.

## Ladder

| Tier | Who | Model | Subagent model ID |
|---|---|---|---|
| 1 | The automation (parent) | Composer 2.5, Fast off | the automation's Model setting |
| 2 | Subagent the parent launches | Grok 4.5, Fast off | `grok-4.5[fast=false]` (unverified) |
| 3 | Subagent the parent launches | Grok 4.7, Fast off | `grok-4.7[fast=false]` (unverified) |

- After tier 3 is not going well: the job's escalation marker, notify, stop.
- One try per tier. Automations have one Model setting and no built-in escalation; the ladder is the parent launching subagents and naming their model.
- "Not going well" (a tier's try ends): two failed fix rounds on the same failing check ([pick-model](pick-model.md): "2 failed rounds on one task → fresh agent one tier up, with a handoff"); or the tier is stuck (no progress between rounds) or out of its depth (cannot diagnose the failure).
- Only the parent does storage operations on PRs (open, edit body, mark ready, merge). Subagents commit and push to the job's branch only; they never open, merge, or close a PR.

## Subagent model fallback

- A named subagent model that is blocked or invalid falls back silently to the parent's model, and the parent is told.
- The parent checks which model the subagent ran on. Same as the parent or unknown → treat as not escalated: say so in the run report, and go to the next tier (or to the owner the job file names, after the last tier).

## Lifecycle

- Fetch `origin/main` first. Read the target repo's own agent rules (`AGENTS.md`, `rules/`) and follow them.
- Per-repo facts (check commands, protected paths, risk tiers, time zone, production access, log sources, metrics): the target repo's `docs/automation.md`, one section per job (`deps`, `clean-code`, `speed`, `sweep`, `fix-from-logs`). Public-AI's own facts sit in the job file's `Public-AI` section. A fact missing → skip the step that needs it; say so in the report. A needed `docs/automation.md` missing → stop; change nothing.
- Runs are unattended. Never stop to ask; skip and report.

## PR

- One open PR per job. Search open PRs for the job's branch prefix; one exists → continue on it, never open another. A job's own open PR is the whole run: green → merge when the job allows; red → fix that branch and stop; pending → leave it, the next run merges.
- Do not edit a file another open PR touches, except to finish that PR.
- Open ready for review (non-draft), Hold PRs included. A job file names its own draft exception.
- Title `<prefix>: <why>`; commit subject says why, at most 72 characters.
- Nothing to change, nothing outdated, nothing red, nothing proven: no PR, silent exit.

- Merge `gh pr merge --merge` only; never `--auto`, squash, or rebase; never delete the branch. Through the PR. No `--admin` bypass, no force, no `--no-verify`, never push main directly.
- GitHub refuses the merge (conflict, branch protection, missing permission) → do not work around it; leave the PR open; notify; stop.

## Notify

- How: the PR stays open, with the job file's escalation marker in the body, and the run's own report/summary (visible in the Cursor Automations run history) states the PR URL, what failed, and what would unblock it. No reviewer request. No Slack.
- When, and the marker text: the job file.

## Merge classes

| Class | When | Rule |
|---|---|---|
| Auto | the job's own change, the repo's checks all green, no protected path, risk Low | the job merges |
| Hold | protected path touched, check cannot run, two sources disagree, risk above Low | PR stays open with the job's marker; never merged; named in the report |

- Protected paths (Hold): `.github/workflows/`, CI config, git hooks (`.husky/`, hook scripts), migrations, database and cloud-function folders, manifest `scripts` sections, deploy config. A repo's `docs/automation.md` may add more.
- The job merges Low only. Spoken approval is not approval.

## Never

- Push to main, force-push, delete a remote branch, merge a red or pending PR, deploy, change hosting settings, write to production.
- `--no-verify`, `CLEAN_CODE_SKIP`, `SKIP`, `HUSKY=0`, any hook bypass. A hook fails → change the code until it passes.
- Weaken, skip, delete, or loosen a test, assertion, or check to get green. Raise a baseline to go green.
- Edit a Dated doc (`YYYY-MM-DD-*`) or a frozen path the repo names.
- Request a reviewer, or post to Slack, Asana, or any tracker. Exception: the ticket the fix-from-logs job files for a complex issue (its job file).

## Checks

- Run the repo's checks for the job in the run's own environment. The gate never reads a GitHub-side run.
- Refactors keep behavior identical: same assertions, same outputs; count assertions before and after.
- A tool a test requires is missing → install it, rerun.

## Privacy

- Public repo: no people's names, family or kids' names, employer or client names, emails, phone numbers, addresses, ticket ids, secrets, home paths, or hostnames in PR, commit, memory, or report.
- Any repo: no secrets, tokens, credentials, IPs, hostnames, project refs, rates, margins, customer data, or full email bodies.
- Production is read-only, and only where the repo's `docs/automation.md` allows the read; otherwise skip that step and report `no access`.

## Memory and report

- Memory: last run date, last PR URL, deferred items, ideas tried and discarded, next area or candidate. The job file adds its own. No secrets, no private names.
- Report: result first; one line per outcome (PR URL, merged or held, what failed, what would unblock). Nothing to do → no report.

## Naming

- Automation name: `<Repo label> <Cadence> <Type>`. Cadence: Daily, Weekly, Monthly. Type: Dependency Updates, Clean Code, Speed, Health Sweep, Retro, Fix From Logs. One repo label per repo, the short label its automations already use.
- Branch `<prefix>/<slug>`, PR title `<prefix>: <why>`. Prefixes: `deps`, `clean`, `speed`, `sweep`, `retro`, `fix`.

## Model policy

- Cheap over fast: no Fast variant on any model, any tier.
- Parent model: Composer 2.5, Fast off. Exception: diagnosis from production logs runs Grok 4.7, Fast off.
- Every job but the exception uses the Ladder.
- Per million tokens: Composer 2.5 $0.50 in / $2.50 out; Grok 4.5 to 4.7 $2 / $6; any Fast variant 2× to 6× more.
- Change a model here and in the automation's Model setting; the prompt names it for the record.

## Schedule

- Cron in UTC in the prompt. Window 00:00–06:00 CST, dependency jobs first.
- Per repo: no two jobs inside 30 minutes of each other. The Cursor Automations list is the one place to check.

## Prompt template

Seven lines. The prompt names, never explains.

```
Automation: <Name>
Repo: CodyTVWeber/<repo>
Trigger: `<cron>` UTC = <cadence> <HH:MM> CST
Role: <one line>
Model: <model> (Fast off)

Follow CodyTVWeber/Public-AI `<job file path>` and `shared/automations.md`. If either cannot be read, stop and report; change nothing.
```

- Role for Ladder jobs: `Ladder: Composer 2.5 → Grok 4.5 subagent → Grok 4.7 subagent → notify Cody`.
- Tools: Memories, Open Pull Request (connected; "Requires connection" means connect it first).
