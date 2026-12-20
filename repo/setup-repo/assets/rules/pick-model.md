# Pick model

Name a generic tier and effort. [model-ids](model-ids.md) maps each tier to a provider's model and rates each model on the factors below.

## Before every spawn

Every agent or subagent spawn, background or foreground, and every resume that switches task: weigh the factors in order (budget gates; the rest choose among what passes), classify the job with the Tiers tree, then set tier and effort explicitly. Never inherit the parent's or the previous worker's model. Expensive tier on mechanical work wastes cost; cheap tier on hard reasoning costs extra rounds. Spawning a skill role: `shared/check-min-tier.sh --skill <name> --tier <tier> [--role R]`; exit 1 → raise the tier.

## Factors

1. Budget: cost per task (tokens × price), not per-token price. Verbose models and high effort burn tokens; caching and batch discounts, plan quotas, and rate limits shift the real cost
2. Ability for the task: a model can be best at UI, agentic tools, long context, vision, or writing ([model-ids](model-ids.md) Factors)
3. Intelligence, the tier, cost rising `fast` → `standard` → `smart`: `fast` follows clear steps, quick tool use, weak on open judgment; `standard` sound code and judgment on a bounded task; `smart` holds a whole plan, weighs tradeoffs, finds subtle bugs
4. Speed: latency and output tokens/s; matters for interactive work, not background work

## Cloud agents

- Speed is standard. Never select a fast variant: a model id or toggle whose name marks fast speed
- Simple or medium work uses a simpler model at standard speed
- The hardest work uses the top model, and only that work
- The `fast` tier below is a capability tier for a host that has a cheaper model. On a cloud agent, map that tier to a simpler standard-speed model

## Tiers

Effort: `low` · `medium` · `high` · `xhigh` · `max`. Always set it: Claude Code defaults to `medium`. Model without the level → its highest level below it. Host with no effort control → `reasoning_effort: <level>` in the prompt. Effort raises output tokens: where it is cheaper per task, lower the effort before the tier.

1. User named a model → use it. Fix round → same agent, model, and effort as launch
2. 2 failed rounds on one task → fresh agent one tier up, with a handoff. `smart` failed → same model at `xhigh` → frontier model ([model-ids](model-ids.md): Anthropic `fable`, OpenAI Astra) → hand back to the user
3. Else the cheapest tier that can do the job. `standard` is the default for most work, research included. `smart` only when `standard` clearly isn't enough, with a one-line reason. Then by job:

| Tier | Job | Effort |
|---|---|---|
| `standard` | Plan, review, research synthesis, root cause. Plan → implement → review: one long-lived agent (`smart` with a stated reason) plans and reviews, resumed to keep the plan | high |
| `smart` | Hard debugging, cross-system design, security-sensitive review | high |
| `fast` | Implement from a clear plan; in plan → implement → review a separate agent implements and fixes, never the planner ([implementers](../development/chains/plan-implement-review/references/implementers.md)) | medium |
| `standard` | Implement where the plan leaves choices, or multi-file logic in unfamiliar code | medium |
| `fast` | Mechanical edit: number bump, rename, docs, config, find/replace | low |
| `fast` | Read-only search, exploration; external tool or MCP call | low |

## Verify up

Output that becomes durable knowledge, or decides what is deleted, is verified one tier up; `fast` findings never land unverified. Verifiers sample the "fine" verdicts, not only the flagged ones. Procedure: [edit-reduce-add](edit-reduce-add.md#verify-the-fold).

Large batches to judge (lint, clean-code, media, similar): cheap filters first, including a decision model as a middle layer, before the expensive tier ([layered-judgment](layered-judgment.md)).

## Writing AI files per tier

Write each step for the cheapest tier the tree assigns it, tier names only ([density](density.md#ai-files-agents-human-skims)). Frontmatter `min-tier` is a floor, not a target: `shared/check-min-tier.sh --help`.
