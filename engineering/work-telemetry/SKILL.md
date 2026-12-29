---
name: work-telemetry
description: >
  Capture and roll up dual-cost work actuals from append-only JSONL events.
  Use when wiring hooks or billing pullers, tagging unmapped events, or
  feeding human/AI minutes and infra cost into outcome-billing.
argument-hint: "[emit|infer] [events.jsonl]"
---

# Work telemetry

Skeleton: emit + infer. Muscle: tag unmapped events. Dual-cost: [outcome-billing_dual-cost](../outcome-billing/references/outcome-billing_dual-cost.md). Schema: [README](README.md).

## Run

1. Emit: `node engineering/work-telemetry/scripts/work-telemetry_emit.mjs --file <events.jsonl> --event '<json>'`
2. Tag unmapped rows (`project` / `work_id` empty) to `(project, work_id)` when context is clear
3. Infer: `node engineering/work-telemetry/scripts/work-telemetry_infer.mjs --file <events.jsonl>`
4. Pass `human_min` and `ai_infra_usd` into [outcome-billing](../outcome-billing/README.md) actuals

## Does not

- Host tracker or cloud billing adapters (external; same JSONL contract)
- Restate the dual-cost pricing model
- Guess `(project, work_id)` inside emit or infer
