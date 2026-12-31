# Fix-from-logs automation

Current. Role: detect production log signatures in the window; emit one deduplicated signal per signature. Shared: [automations](../../../../shared/automations.md). Emergency source: runs every day.

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Config

Job key `fix_from_logs`, read through [Config](../../../../shared/automations.md#config): `schedule`, `log_sources`, `since_hours`, `warn_threshold`; top-level `production_read`.

- `log_sources` are opaque refs. Credentials never enter the config, memory, or report.
- `production_read` false → report `no access`; emit nothing.

## Run

1. Validate the config. Fetch the window: `since` = last successful run end, else `since_hours` (default 24).
2. Read each allowed source as NDJSON. Production stays read-only.
3. Run `node development/intake/intake-logs/scripts/detect-window.mjs --root . --since <since> --warn-threshold <n> --production-read <bool>` on those lines.
4. Stop. The script appends `.ai/intake/signals.jsonl` through `development/intake/signal.mjs`. Full chain starts at `request`.

## Detection

Pinned by `scripts/tests/detect-window.test.mjs`. A signature is message plus stack, ignoring ids and timestamps. It qualifies when:

- error level at least once in the window; or
- a sync run or cron job failed in the window; or
- warn level `warn_threshold` or more times in the window (default 3).

One-off warnings stay off the queue. Rows before `since` never emit. Malformed lines go to `.ai/intake/unparsed/logs.jsonl`. The same fingerprint updates the queue line.

## Memory

Window end of this run.

## Report

One line per emitted fingerprint. Nothing qualified → silent.
