# Cursor Automations

Current. Shared by every Cursor Automation. Job file: `<skill>/references/cursor-automation.md`. That file links here and does not restate this. Placement: [skills-tree](skills-tree.md).

Job prompt vs the job file → the job file wins. Unreadable job file or this file → stop; change nothing.

## Workers

The Cursor Automation (the parent) and the subagents it launches do all the work, from spin-up through the run to spin-down, in their own environment, including every check in the gate. GitHub stores the repos, branches, and PRs only. `git` and `gh` are used only for storage operations the job file names.

## Ladder

- One try per tier. Automations have one Model setting and no built-in escalation; the ladder is the parent launching subagents and naming their model.
- "Not going well" (a tier's try ends): two failed fix rounds on the same failing check ([pick-model](pick-model.md): "2 failed rounds on one task → fresh agent one tier up, with a handoff"); or the tier is stuck (no progress between rounds) or out of its depth (cannot diagnose the failure).
- Only the parent does storage operations on PRs (open, edit body, mark ready, merge). Subagents commit and push to the job's branch only; they never open, merge, or close a PR.

## Subagent model fallback

- A named subagent model that is blocked or invalid falls back silently to the parent's model, and the parent is told.
- The parent checks which model the subagent ran on. Same as the parent or unknown → treat as not escalated: say so in the run report, and go to the next tier (or to the owner the job file names, after the last tier).

## PR

- Merge commit only, through the PR. No `--admin` bypass, no force, no `--no-verify`, never push main directly.
- GitHub refuses the merge (conflict, branch protection, missing permission) → do not work around it; leave the PR open; notify; stop.

## Notify

- How: the PR stays open, with the job file's escalation marker in the body, and the run's own report/summary (visible in the Cursor Automations run history) states the PR URL, what failed, and what would unblock it. No reviewer request. No Slack.
- When, and the marker text: the job file.
