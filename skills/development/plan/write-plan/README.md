# write-plan

AI-agnostic skill: write a dated plan markdown file, commit, push, and **ensure a PR exists** (create only if none already for that branch).

Used standalone or as **Phase A** of [plan-implement-review](../../chains/plan-implement-review/).

**Always starts from fresh latest `origin/main`** — never writes a plan on top of a feature branch. See §0 in `write-plan.md`.

Branch and PR steps call `skills/development/chains/plan-implement-review/scripts/{fresh-branch,pr-find}.sh` (repo-root-relative). Outside this repo, install that `scripts/` dir too.

If the work came from a **tracker task** (e.g. Asana), post one Plan comment — rules in [tracker-comments.md](../../chains/plan-implement-review/references/tracker-comments.md).

Large or vague tasks run [`align`](../align/) first (human agrees the work; turn ends after the question). UI tasks get a design fidelity check ([figma-fidelity](../align/references/figma-fidelity.md)). An existing `docs/align/<topic>/spec.md` is the plan's scope source; its `alignment.md` `Ticket:` line (see [`ticket`](../ticket/)) names the ticket for branch and commit subjects.

A change that deploys also gets a Monitoring plan ([template](../../ship/monitor/assets/templates/monitoring-plan.md), checked by `skills/development/ship/monitor/scripts/check-plan.sh`); [`monitor`](../../ship/monitor/) runs it after the PROD deploy.

Runtime work carries a **Verification** pyramid (system + api observables, not unit tests), checked by `skills/development/build/verify-change/scripts/check-pyramid.sh`. ATDD and script implementers code against those rows; [`verify-change`](../../build/verify-change/) runs them.

## Install

### Grok

```bash
# Prefer symlink so repo edits are live:
ln -sfn <repo>/skills/development/plan/write-plan ~/.grok/skills/write-plan
# SKILL.md already → write-plan.md inside that dir
```

### Claude Code

```bash
cp <repo>/skills/development/plan/write-plan/write-plan.md ~/.claude/commands/write-plan.md
```

## Invoke

- `/write-plan`
- “Write a plan for …”
- Automatically as plan-builder inside `/plan-implement-review`
