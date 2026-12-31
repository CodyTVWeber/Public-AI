# Retro automation

Current. Role: lookback over agent transcripts and PR review comments; emit one deduplicated signal per finding. Shared: [automations](../../../shared/automations.md).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Run

1. Validate the config. Export the named `sources` into a dump directory outside the repo. Never commit dumps. A missing source → skip it; say so in the report.
2. Run `node repo/learn/scripts/lookback.mjs --dir "$DUMP" --cadence <cadence> --format json --min <min_occurrences>`.
3. Pipe that JSON to `node repo/learn/scripts/emit-retro.mjs --root .`.
4. Stop. Full chain starts at `request`.

No findings → silent.

## Privacy

Strict. No secrets, tokens, emails, home paths, employer names, or ticket ids in any excerpt, memory, or signal.

## Memory

Last window scanned, last emitted fingerprints.

## Config

Job key `retro`: `schedule`, `cadence`, `sources`, `min_occurrences`.
