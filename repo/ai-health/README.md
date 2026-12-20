# AI health

Script-only health suite for this pack. Zero LLM judges.

```sh
node repo/ai-health/ai-health.mjs --report
node repo/ai-health/ai-health.mjs --ci
node repo/ai-health/ai-health.mjs --canary
```

| Mode | Effect |
| --- | --- |
| `--report` | Advisory JSON. Default |
| `--ci` | Exit 1 on layer 1 wiring, catalog, links, reachability |
| `--canary` | Temp fixture plus installed CLIs. Skip when a CLI is absent |

Layer 1 reuses `shared/check-skill-catalog.sh`, `shared/check-links.sh`, `shared/check-slash-only.sh`, and `repo/setup-repo/scripts/verify-repo.sh`. Runtime load proof joins `repo/learn` adapters and optional read logs. Shell-only reads are weak. Load proof never fails `--ci`.

Layer 2 unused and density findings stay advisory. Files younger than 60 days, `experimental/`, shared lower-level rules, and slash-only aliases are exempt.

Layer 3 reports eager-budget numbers from `shared/measure-eager-context.sh` and `shared/eager-budget.json`. This suite does not change the budget or trim `AGENTS.md`. Near-duplicates, skill-description overlap, and generalize clusters are reports. Nothing is deleted.

`--logs DIR` points at transcript or read-log dumps. Optional gate logs are consumed when present.
