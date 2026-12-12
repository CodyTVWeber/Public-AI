# Speed automation

Current. Role: one measured speed improvement per PR; never regress. Shared: [automations](../../../shared/automations.md) (workers, Ladder, PR, merge classes, never, privacy, naming, model policy).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Sources

- Method: `CodyTVWeber/Public-AI` `engineering/speed-up/SKILL.md`. Cycle: measure, classify the long pole, fix the cheapest class first, re-measure, lock the baseline. Never tune a guess. Read the area file under `engineering/speed-up/references/` that matches the metric from Public-AI; never vendor-copy it into the target repo.
- Metrics, baseline file, targets, gate command, and baseline refresh command: the config's `jobs.speed` (`metrics`, `baseline_file`, `targets_file`, `measure_check`, `gate_checks`, `runs`, `min_gain_pct`, `tie_break`).

## Run

1. Fetch `origin/main`. Full suite red → stop; no speed PR; the health-sweep job owns it.
2. Missing baseline (first run): add the measure script, baseline, targets, and check script in one PR titled `speed: add perf baseline`. No optimization in it. It is Auto-class when it touches no protected path.
3. Measure on an idle machine; note load. Time every unit. Each timing is the median of 3. The long pole is the unit that sets wall time.
4. All metrics meet baseline and targets → stop; no PR.
5. Classify the long pole before changing anything:

| Class | Sign |
|---|---|
| Broken or hung | Timeouts, retries, failing setup |
| Real wait | sleep, poll interval, backoff |
| Process spawns | jq, git, subshell, or stub executable per step |
| Repeated setup | Fixtures, repos, containers, installs rebuilt per case |
| Serial independent work | Units that share nothing run one by one |
| Network or cold cache | Downloads, first-run work |
| Plain compute | CPU bound after the rest is gone |

6. Pick the single worst metric versus target or baseline. One improvement, cheapest class first: broken, waits, spawns, repeated setup, batch/cache/skip, parallel, fast/slow or lazy-load tier.
7. Keep the change only if that metric is at least 5% better, or crossed its target, and no other metric regressed past the gate. Otherwise discard it and remember the idea.
8. Behavior identical. Do not change what a test or check proves. Do not delete a test, loosen an assertion, drop a check, or move a test to a slow list only to look faster. Delete only true duplicates. Count assertions before and after.
9. Only a speed PR lowers a baseline, in the same PR as the proof. Refresh the baseline file in that PR.

## Pull request

- Branch `speed/<slug>`. Title `speed: <metric> <before> to <after>`.
- A `speed/` PR is open → use it; never open another.
- Auto class: gate green, suite green, metric at least 5% faster (or first-run baseline), no protected path, no frontend bundle change in a repo whose rules hold it. Merge `gh pr merge --merge`. Otherwise Hold.
- Body: item, class fixed, before and after (median of 3, command used), assertion counts, what changed, other metrics, suite total, baseline file changed.
- Production reads (edge or query metrics) only when `production_read` is true and the metric has `production: true`; otherwise skip those metrics and say so.

## Memory

Last value per metric, targets, last PR and its gain, ideas tried and discarded, last suite total, slowest files.
## Config

Job key `speed`, read through [Config](../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `baseline_file`, `targets_file`, `measure_check`, `runs`, `min_gain_pct`, `metrics`, `tie_break`, `hold_paths`, `gate_checks`; top-level `protected_paths`, `checks`, `production_read`.

- Each timing is the median of `runs` (default 3). Keep a change only when the metric gains at least `min_gain_pct` (default 5) or crosses its `target`, and no metric passes its `max_regression`.
- `better: higher` metrics invert the comparisons. A speed PR touching `hold_paths` is a Hold.
- `mode: report`: measure and report; change nothing. `auto_merge` false → the PR stays open.
- Speed gate script: `repo/check-test-time.sh` (total over max(5%, 2s), a file over baseline by max(20%, 1s), a new file over 2s fails). Slow tier list `repo/slow.list`. A new unit's cap may be added in the same diff as the proof. Worked example: `shared/tests.md#speed`.
