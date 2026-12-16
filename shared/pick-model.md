# Pick model

Name a generic tier and effort. [model-ids](model-ids.md) maps each tier to a provider's model and rates each model on the factors below.

## Before every spawn

Every agent or subagent spawn, background or foreground, and every resume that switches task: weigh the factors, classify the job with the tree, then set tier and effort explicitly. Never inherit the parent's or the previous worker's model by default.

Spawning a skill role: `shared/check-min-tier.sh --skill <name> --tier <tier> [--role R]`; exit 1 → raise the tier.

Expensive tier on mechanical work wastes cost; cheap tier on hard reasoning costs extra rounds.

## Factors

Weigh in this order. Budget gates; the rest choose among what passes.

1. Budget: cost per task (tokens × price), not per-token price. Verbose models and high effort burn tokens; caching and batch discounts, plan quotas, and rate limits shift the real cost
2. Ability for the task: a model can be best at UI, agentic tools, long context, vision, or writing ([model-ids](model-ids.md) Factors)
3. Intelligence: the tier
4. Speed: latency and output tokens/s; matters for interactive work, not background work

## Tiers

| Tier | Capability | Cost |
|---|---|---|
| `smart` | Strongest reasoning; holds a whole plan, weighs tradeoffs, finds subtle bugs | highest |
| `standard` | Sound code and judgment on a bounded task | mid |
| `fast` | Follows clear steps; quick tool use; weak on open judgment | lowest |

Effort: `low` · `medium` · `high` · `xhigh` · `max`. Always set it: Claude Code defaults to `medium`. Model without the level → its highest level below it. Host with no effort control → `reasoning_effort: <level>` in the prompt. Effort raises output tokens: where it is cheaper per task, lower the effort before the tier.

## Tree

1. User named a model → use it
2. Fix round → same agent, model, and effort as launch
3. 2 failed rounds on one task → fresh agent one tier up, with a handoff. `smart` failed → same model at `xhigh` → frontier model ([model-ids](model-ids.md): Anthropic `fable`, OpenAI Astra) → hand back to the user
4. Else the cheapest tier that can do the job. `standard` is the default for most work, research included. `smart` only when `standard` clearly isn't enough, with a one-line reason. Then by job:

| Job | Tier | Effort |
|---|---|---|
| Plan, review, research synthesis, root cause | `standard` | high |
| Hard debugging, cross-system design, security-sensitive review | `smart` | high |
| Implement from a clear plan | `fast` | medium |
| Implement where the plan leaves choices, or multi-file logic in unfamiliar code | `standard` | medium |
| Mechanical edit: number bump, rename, docs, config, find/replace | `fast` | low |
| Read-only search, exploration; external tool or MCP call | `fast` | low |

Plan → implement → review: one long-lived `standard` agent (`smart` with a stated reason) plans and reviews, resumed so it keeps the plan; a separate `fast` agent implements and fixes ([implementers](../development/chains/plan-implement-review/references/implementers.md)), never the planner.

## Verify up

Output that becomes durable knowledge, or decides what is deleted, is verified one tier up; `fast` findings never land unverified. Verifiers sample the "fine" verdicts, not only the flagged ones. Procedure: [edit-reduce-add](edit-reduce-add.md#verify-the-fold).

## Writing AI files per tier

- Write each step for the cheapest tier the tree above assigns it; tier names only (`fast`, `standard`, `smart`), never model names
- Mechanical detail lives in scripts (`--help`) or the spawn brief, not in longer shared prose
- Every explicit step for `fast` ends with an exit: "if <condition> fails, stop and report"
- Frontmatter `min-tier`: lowest tier that must succeed following the file, a floor not a target; one value, or per role `min-tier: {orchestrator: standard, worker: fast}`. Checked by `shared/check-min-tier.sh`
