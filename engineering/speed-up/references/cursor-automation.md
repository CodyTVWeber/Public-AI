# Speed automation

Current. Role: measure configured metrics; emit one deduplicated signal per metric that misses baseline or target. Shared: [automations](../../../shared/automations.md).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Run

1. Validate the config. Fetch `origin/main`.
2. Run `measure_check`. Each timing is the median of `runs` (default 3).
3. A metric misses when it is worse than baseline by more than `max_regression`, or short of `target`. Emit `source` `speed`, `kind` `debt`, `title` the metric name, `source_id` the metric name, `actual` the measured value.
4. Pipe JSON lines to `node development/intake/scripts/emit-findings.mjs --root .`.
5. Stop. Full chain starts at `request`.

All metrics meet baseline and targets → silent.

## Memory

Last value per metric.

## Config

Job key `speed`: `schedule`, `measure_check`, `metrics`, `baseline_file`, `runs`, `min_gain_pct`.
