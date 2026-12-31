# AI health

Script-only health suite for this pack. Zero LLM judges.

```sh
node repo/ai-health/ai-health.mjs --report
node repo/ai-health/ai-health.mjs --ci
node repo/ai-health/ai-health.mjs --canary
node repo/ai-health/ai-health.mjs --collect --slug AGENTS.md --grade 2 --tag ok --session local
node repo/ai-health/ai-health.mjs --batch
node repo/ai-health/ai-health.mjs --sweep
node repo/ai-health/ai-health.mjs --sweep --dry-run
```

| Mode | Effect |
| --- | --- |
| `--report` | Advisory JSON. Default |
| `--ci` | Exit 1 on layer 1 wiring, catalog, links, reachability |
| `--canary` | Temp fixture plus installed CLIs. Skip when a CLI is absent |
| `--sweep` | Full-repo checks from `.automation.yml` `jobs.health_sweep.sweep_checks` (includes `complexity` via `shared/check-complexity.mjs` + `shared/complexity.json`). Writes `repo-health.json` (checks, sprawl, per-folder size, complexity hotspots/cleanup, issues). Upserts GitHub issue `repo-health: weekly sweep` (label `repo-health`) from red, warnings, scrutinize, or complexity cleanup rows; comments when failing fingerprints change; closes when all green and no scrutinize/cleanup. Folder metrics use `--depth` (default 3) and `ai-health_sweep_thresholds.json` (advisory). Complexity section lists top file/folder hotspots and cleanup rows (coverage-first, then genuine simplification; links `shared/tests.md#coverage-before-simplify` when that anchor exists). Issue section summarizes GitHub issues (counts, labels, 7d/28d open/close, stale ≥21d, title-dupe clusters, area map, automation vs human, complexity hotspot overlap); advisory; skips fetch when no `GITHUB_TOKEN`/`GH_TOKEN`. Issue shows net lines removed, top-15 folders, scrutinize, complexity hotspots/cleanup, and issues. Exit 0 unless the sweep crashes. `--dry-run` skips issue writes |

Layer 1 reuses `shared/check-skill-catalog.sh`, `shared/check-links.sh`, `shared/check-slash-only.sh`, and `repo/setup-repo/scripts/verify-repo.sh`. Runtime load proof joins `repo/learn` adapters and optional read logs. Shell-only reads are weak. Load proof never fails `--ci`.

Layer 2 unused and density findings stay advisory. Files younger than 60 days, `experimental/`, shared lower-level rules, and slash-only aliases are exempt.

Layer 3 reports eager-budget numbers from `shared/measure-eager-context.sh` and `shared/eager-budget.json`. This suite does not change the budget or trim `AGENTS.md`. Near-duplicates, skill-description overlap, and generalize clusters are reports. Nothing is deleted.

`--logs DIR` points at transcript or read-log dumps. Optional gate logs are consumed when present.

Layer 4 writes sampled markers to `~/.cache/public-ai/telemetry.jsonl`. Session ids are stored as a local salted hash. `--batch` prints the weekly report. Posting stays off unless `--post` and repo variable `AI_HEALTH_POST=1` are both set. The scheduled workflow `.github/workflows/ai-health.yml` runs `--sweep` first (issue + artifact), then keeps the optional `--batch` / `AI_HEALTH_POST` step as a separate `ai-health` issue path. Enable posting: set repository variable `AI_HEALTH_POST` to `1`. Leave it unset to keep batch posting off.

Sweep issue body embeds intake `ci` signals. After each non-dry `--sweep`, `appendFailingSignals` writes those same red/warn checks onto `.ai/intake/signals.jsonl`. Health-sweep and clean-code automations also emit findings through `detect-checks` / `emit-actions-checks`. Check list source of truth: `.automation.yml` `checks` plus `jobs.health_sweep.sweep_checks` (full-repo args; `quality_all` is the all-tracked form of the clean-code floor). Issue signals live in the `--sweep` runner (`ai-health_issues*.mjs`), same advisory lane as size/sprawl; not a red/green `sweep_checks` entry. Workflow already has `issues: write` (includes read).

Consumer collector: `packages/public-ai-sync/assets/telemetry-collect.mjs`.
