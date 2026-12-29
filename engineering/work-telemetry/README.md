# Work telemetry

Append-only JSONL actuals for dual-cost billing. Skeleton scripts emit and infer; AI only tags unmapped events to `(project, work_id)`. Dual-cost model: [outcome-billing_dual-cost](../outcome-billing/references/outcome-billing_dual-cost.md). Chain: [outcome-billing](../outcome-billing/README.md).

## Event schema (`events.jsonl`)

One JSON object per line:

| Field | Required | Notes |
| --- | --- | --- |
| `ts` | auto | UTC ISO-8601; filled when omitted |
| `kind` | yes | Free-form event name |
| `actor` | yes | `human` \| `ai` \| `infra` |
| `source` | yes | `hook` \| `git` \| `forge` \| `voice` \| `chat` \| `email` \| `cloud-agent` \| `infra` |
| `project` | no | Empty → unmapped |
| `work_id` | no | Empty → unmapped |
| `duration_s` | no | Explicit span (calls, agent runtime) |
| `cost_usd` | no | AI/infra spend |
| `meta` | no | Opaque object |

## Scripts

| Script | Job |
| --- | --- |
| `scripts/work-telemetry_emit.mjs` | Validate and append one event |
| `scripts/work-telemetry_infer.mjs` | Roll up human/AI minutes and infra cost |

```bash
node scripts/work-telemetry_emit.mjs --file events.jsonl --event '{"kind":"edit","actor":"human","source":"hook","project":"demo","work_id":"w1"}'
node scripts/work-telemetry_infer.mjs --file events.jsonl
```

Infer output: `{human_min, ai_min, ai_infra_usd, by_project, by_work_id, event_count, unmapped_count, config}`.

Human time errs generous: burst merge, gap bridge, pad before/after, min burst floor, union of overlapping `duration_s`. AI time sums `ai` `duration_s`. `ai_infra_usd` sums `cost_usd` on `ai` and `infra` actors.

## Hooks and emitters

| Source | Wire |
| --- | --- |
| Agent session / tool hooks | Call emit on tool start/end with `source: hook`, `actor: human` or `ai` |
| Git hooks | Emit commits/pushes with `source: git` |
| Forge / CI | Pull job minutes and cost; emit `source: forge` |
| Voice / chat / email | Emit when a session or thread maps to work |
| Cloud agents | Emit runtime + billed cost with `source: cloud-agent` |
| Infra billing pullers | Emit `actor: infra`, `cost_usd` |

## AI classification (thin)

Deterministic emit leaves `project` / `work_id` empty when unknown. AI maps those rows to `(project, work_id)` and rewrites or appends corrected events. Infer counts them in `unmapped_count` until tagged.

## External adapters

Project/tracker adapters and hosting/DB usage pullers live **outside** this repo. They emit or consume this JSONL/JSON contract. Public-AI holds the schema and the emit/infer skeleton only.

## Skill

[work-telemetry](SKILL.md)
