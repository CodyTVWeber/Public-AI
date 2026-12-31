# Health-sweep automation

Current. Role: run the suite and named red checks; emit one deduplicated signal per red check. Shared: [automations](../../../../shared/automations.md).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Config

Job key `health_sweep`, read through [Config](../../../../shared/automations.md#config): `schedule`, `suite_check`, `fix_red_checks`; top-level `checks`.

## Run

1. Validate the config. Fetch `origin/main`.
2. Run the check named by `suite_check` (never a fast variant). Record `{name, exit, log_tail}`.
3. Run each `fix_red_checks` entry the same way. Warnings are not this job.
4. Pipe the JSON lines to `node development/intake/intake-ci/scripts/detect-checks.mjs --root .` (or `emit-actions-checks.mjs` when the feed uses `check_name` / `job_name`).
5. Stop. Full chain starts at `request`. Weekly `--sweep` also appends failingSignals through `ai-health_sweep_intake.mjs`.

## Detection

Pinned by `scripts/tests/detect-checks.test.mjs`. Admit when `conclusion` is `failure` or `exit` is not 0. One name, one signal. A pass emits nothing. A nameless failure goes to unparsed. The same fingerprint updates the queue line.

A missing tool is a signal (`actual` names the tool), not a machine install inside this job.

## Memory

Last suite exit, last emitted fingerprints.

## Report

One line per red check. Nothing red → silent.
