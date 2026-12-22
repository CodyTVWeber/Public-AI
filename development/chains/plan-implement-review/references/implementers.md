# Implementer tiers and host adapters

Tier and effort per job: [pick-model](../../../../shared/pick-model.md). Tier → model id per provider: [model-ids](../../../../shared/model-ids.md). This file holds host spawn calls, spawn slugs, and CLI profiles. Host data, vendor-named by design.

- Host without subagents → run `scripts/run-implementer.sh` (see Script profiles)
- Legacy tier names: `strong` = `smart`; `cheap` = `fast`; `cheap-low` = `fast` at `low` effort (script id `fast-low`)

## "Spawn" = connected background agent

| Preferred | Fallback |
|---|---|
| Host background subagent the orchestrator stays connected to and can resume | `scripts/run-implementer.sh` when the host has no agent API |

Persist `subagent_id` (agent) and/or `session_id` (script) with `scripts/pir-state.sh set` (state: `/tmp/pir-<topic>/state.json`). Feature role uses `subagent_id` / `session_id`; ATDD, script, and before roles use `atdd_*`, `script_*`, and `before_*` ([implement](../../../build/implement/implement.md) Spawn step 5). `run-implementer.sh` is the feature role only.

## Host adapters

| Host | `smart` slug | `fast` slug | Spawn | Resume | Skills dir |
|---|---|---|---|---|---|
| Cursor/Grok | Task `cursor-grok-4.6-medium` | Task `composer-2.5` | `spawn_subagent` with `model`, `background: true`, `description: "[implementer] <topic> rN"`, `capability_mode` allowing edit + git | `spawn_subagent` + `resume_from: <subagent_id>`, same slug. Model switch fails with `MODEL_SWITCH_INCOMPATIBLE_AGENT` | `~/.grok/skills/` |
| Claude | per [model-ids](../../../../shared/model-ids.md) | per [model-ids](../../../../shared/model-ids.md) | Background agent / Task with `model` set to the tier's alias | Resume the same agent | `~/.claude/skills/` |
| Other | per [model-ids](../../../../shared/model-ids.md) | per [model-ids](../../../../shared/model-ids.md) | host subagent API | same agent id | per host; [AI-setup](../../../../repo/ai-setup/README.md) |

- `standard` on every host: per [model-ids](../../../../shared/model-ids.md)
- Host cannot set effort on spawn → put `reasoning_effort: <effort>` in the agent prompt
- Orchestrator model unknown → first installed script profile for the tier; none → `run-implementer.sh`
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
| `composer-2.5` | `fast` | `grok` | `grok-composer-2.5-fast` | host default |
| `grok-medium` | `fast` | `grok` | `grok-4.5` | `medium` |
| `grok-low` (`grok-4.5-low`, `grok-4.5-low-effort`, `grok45-low`) | `fast-low` | `grok` | `grok-4.5` | `low` |
| `claude-haiku` | `fast`, `fast-low` | `claude` | `haiku` | host default |
| `claude-sonnet` | `standard` | `claude` | `sonnet` | host default |
| `grok-4.5` | `smart` | `grok` | `grok-4.5` | host default |
| `claude-opus` | `smart` | `claude` | `opus` | host default |

- Ids are aliases of tiers; legacy tier names map as above. A tier picks the first table row whose CLI is installed. `smart` implementer only when the user forces it or [pick-model](../../../../shared/pick-model.md) escalates
- `.psv` rows: `profile|ids|tiers|cli|model|effort|effort_args` and `cli|name|base_args|launch_args|resume_args`. `{placeholder}` words with an empty value drop out. `PIR_EXTRA_ARGS` replaces `effort_args`
- Check CLIs: `command -v grok`, `command -v claude`; list models with `grok models`
- Skip a profile whose model id the CLI does not list
- Session id: pre-generated UUID passed on launch, or parsed from JSON `sessionId` / `session_id`; saved with `pir-state.sh set session_id=…`

## Selection

1. User set `implementer=<tier or id>` → use it; error if CLI or model missing. An explicit profile id skips eco adjust
2. Else tier and effort from [pick-model](../../../../shared/pick-model.md) (including [Eco mode](../../../../shared/pick-model.md#eco-mode)), mapped through the orchestrator host's adapter row; unknown host → first installed script profile for the tier
3. Prefer background agent; script only as fallback
4. Implementer is a separate agent or process from the orchestrator (isolation, resume)

Eco modes via `AI_MODEL_MODE` or `.ai/model-mode` (`shared/resolve-model-tier.sh` before profile pick):

- `eco-model` / `eco`: tier `smart`/`strong` → `standard`, `standard` → `fast`, `fast`/`cheap` → `fast`
- `eco-effort`: tier unchanged; when the effective tier is `fast`, pick `fast-low`
- `hyper-eco`: both (e.g. `standard` → `fast-low`)
- Profile ids are unchanged

## Effort and context

| Rule | Value |
|---|---|
| Effort | per [pick-model](../../../../shared/pick-model.md); host default where the host sets none |
| Context cap | 200k tokens per implementer agent. `implement` §Budget defines checkpoint |

## Worktrees

Single implementer: no `--worktree`. It works on the plan/feature branch in the main checkout; the orchestrator never hard-resets that branch mid-run. Worktrees only for parallel implement slices (implement §Parallel slices), merged and removed before the phase ends. Repo forbidding worktrees → `--mode clone`.

## Permissions

Implementer may auto-approve only inside its own agent process. Orchestrator keeps normal project approval rules for prod and migrations.
