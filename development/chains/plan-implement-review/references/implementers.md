# Implementer tiers and host adapters

Skills name capability tiers. This file maps tiers to host products: the only place vendor model slugs, spawn flags, and CLI flags live. Host data, vendor-named by design.

## Tiers

| Tier | Role | Model class | Effort |
|---|---|---|---|
| `strong` | planner, reviewer, orchestrator | strongest available | host default |
| `cheap` | implementer, fixer (same agent as launch) | cheap/fast | `medium` |
| `cheap-low` | mechanical implementer: renames, docs, config, one file, no logic change | cheap/fast | `low` |

- Never default the implementer to the orchestrator's model when a cheaper tier exists
- Host without subagents → run `scripts/run-implementer.sh` (see Script profiles)
- Hard work stays on `strong`. Two failed rounds at `medium` = plan unclear or task needs the orchestrator; hand back, never raise effort

## "Spawn" = connected background agent

| Preferred | Fallback |
|---|---|
| Host background subagent the orchestrator stays connected to and can resume | `scripts/run-implementer.sh` when the host has no agent API |

Persist `subagent_id` (agent) and/or `session_id` (script) with `scripts/pir-state.sh set` (state: `/tmp/pir-<topic>/state.json`). Feature role uses `subagent_id` / `session_id`; ATDD and script roles use `atdd_*` and `script_*`. `run-implementer.sh` is the feature role only.

## Host adapters

| Host | `strong` slug | `cheap` / `cheap-low` slug | Spawn | Resume | Skills dir |
|---|---|---|---|---|---|
| Cursor/Grok | Task `cursor-grok-4.6-medium` | Task `composer-2.5` | `spawn_subagent` with `model`, `background: true`, `description: "[implementer] <topic> rN"`, `capability_mode` allowing edit + git | `spawn_subagent` + `resume_from: <subagent_id>`, same slug. Model switch fails with `MODEL_SWITCH_INCOMPATIBLE_AGENT` | `~/.grok/skills/` |
| Claude | Sonnet or Opus | Haiku | Background agent / Task with model `haiku` | Resume the same agent | `~/.claude/skills/` |
| Other | host's strongest | host's cheapest | host subagent API | same agent id | per host; [AI-setup](../../../../repo/ai-setup/README.md) |

- Host cannot set effort on spawn → put `reasoning_effort: <tier effort>` in the agent prompt
- Orchestrator model unknown → cheapest installed tier row; none → `run-implementer.sh`
- Resume uses the same slug and effort as launch. Never change effort mid-session; a fresh agent after handoff may pick again

## Planner hosts

| Host | Plan surface | Delegation | Status |
|---|---|---|---|
| Cursor | Projects (inner loop); Plan mode writes Markdown plans; host store `.cursor/plans/` | async, nestable subagents; `/worktree`, CLI `--worktree` | claimed, not verified |
| Claude Code | plan mode; plan written to a file on request | subagents, background agents, worktrees | claimed, not verified |
| OpenAI Codex | plan in the task before edits | parallel cloud tasks, one sandbox each | claimed, not verified |
| Google Jules | plan shown for approval before coding | async tasks in cloud VMs | claimed, not verified |
| Other / unknown | ask the agent to write the plan file | separate background process per implementer | n/a |

- Check the host's docs before relying on a row. No planner-delegator agent product is known; use Other

## Script profiles

Data: [implementer-profiles.psv](implementer-profiles.psv), read by `scripts/run-implementer.sh`. Pass a tier or a profile id.

| Profile id (aliases) | Tier | CLI | Model | Effort |
|---|---|---|---|---|
| `composer-2.5` | `cheap` | `grok` | `grok-composer-2.5-fast` | host default |
| `grok-medium` | `cheap` | `grok` | `grok-4.5` | `medium` |
| `grok-low` (`grok-4.5-low`, `grok-4.5-low-effort`, `grok45-low`) | `cheap-low` | `grok` | `grok-4.5` | `low` |
| `claude-haiku` | `cheap`, `cheap-low` | `claude` | `haiku` | host default |
| `grok-4.5` | `strong` | `grok` | `grok-4.5` | host default |
| `claude-sonnet` | `strong` | `claude` | `sonnet` | host default |

- Ids are aliases of tiers. A tier picks the first table row whose CLI is installed. `strong` only when the user forces it
- `.psv` rows: `profile|ids|tiers|cli|model|effort|effort_args` and `cli|name|base_args|launch_args|resume_args`. `{placeholder}` words with an empty value drop out. `PIR_EXTRA_ARGS` replaces `effort_args`
- Check CLIs: `command -v grok`, `command -v claude`; list models with `grok models`
- Skip a profile whose model id the CLI does not list
- Session id: pre-generated UUID passed on launch, or parsed from JSON `sessionId` / `session_id`; saved with `pir-state.sh set session_id=…`

## Selection

1. User set `implementer=<tier or id>` → use it; error if CLI or model missing
2. Else map the orchestrator host to its `cheap` adapter row; unknown host → first installed script profile in table order
3. Prefer background agent; script only as fallback
4. Implementer is a separate agent or process from the orchestrator (isolation, resume)

## Effort and context

| Rule | Value |
|---|---|
| Default effort | `medium` where the host sets effort |
| `low` | `cheap-low` tier only |
| `high` | Never auto-selected |
| Context cap | 200k tokens per implementer agent. `implement` §Budget defines checkpoint |

## Worktrees

Single implementer: no `--worktree`. It works on the plan/feature branch in the main checkout; the orchestrator never hard-resets that branch mid-run. Worktrees only for parallel implement slices (implement §Parallel slices), merged and removed before the phase ends. Repo forbidding worktrees → `--mode clone`.

## Permissions

Implementer may auto-approve only inside its own agent process. Orchestrator keeps normal project approval rules for prod and migrations.
