# Pick model

Name a generic tier and effort. [model-ids](model-ids.md) maps each tier to a provider's model.

## Before every spawn

Every agent or subagent spawn, background or foreground, and every resume that switches task: classify the job with the tree, then set tier and effort explicitly. Never inherit the parent's or the previous worker's model by default.

- Expensive tier on mechanical work → wasted cost and time
- Cheap tier on hard reasoning (design, review, root cause, research synthesis) → wrong answers and extra rounds

## Tiers

| Tier | Capability | Cost |
|---|---|---|
| `smart` | Strongest reasoning; holds a whole plan, weighs tradeoffs, finds subtle bugs | highest |
| `standard` | Sound code and judgment on a bounded task | mid |
| `fast` | Follows clear steps; quick tool use; weak on open judgment | lowest |

Effort: `low` · `medium` · `high` · `xhigh` · `max`. Always set it: Claude Code defaults to `medium`. Model without the level → its highest level below it. Host with no effort control → `reasoning_effort: <level>` in the prompt.

## Tree

1. User named a model → use it
2. Fix round → same agent, model, and effort as launch
3. 2 failed rounds on one task → fresh agent one tier up, with a handoff. `smart` failed → same model at `xhigh` → frontier model ([model-ids](model-ids.md): Anthropic `fable`, OpenAI Astra) → hand back to the user
4. Else by job:

| Job | Tier | Effort |
|---|---|---|
| Plan, design, review, hard debugging, root cause, research synthesis | `smart` | high |
| Implement from a clear plan | `fast` | medium |
| Implement where the plan leaves choices, or multi-file logic in unfamiliar code | `standard` | medium |
| Mechanical edit: number bump, rename, docs, config, find/replace | `fast` | low |
| Read-only search, exploration | `fast` | low |
| External tool or MCP call | `fast` | low |

## Plan → implement → review

- Plan and review: one long-lived `smart` agent; resume it for review so it keeps the plan
- Implement and fix rounds: a separate `fast` agent ([implementers](../skills/development/chains/plan-implement-review/references/implementers.md)); never the planner
