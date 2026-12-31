# Clean-code automation

Current. Role: scan one area for clean-code misses; emit one deduplicated signal per miss. Shared: [automations](../../../shared/automations.md).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Canonical rules (read, never copy)

Read from `CodyTVWeber/Public-AI`: `shared/clean-code.md`, `shared/easy-to-change.md`, `shared/business-capability-structure.md#dry`, `shared/source-of-truth.md`. The target repo's `AGENTS.md` wins on conflict.

## Run

1. Validate the config. Take the next area from memory (`areas`, else top-level folders).
2. Run `scan_check` when named. Collect each error as a finding: `source` `clean-code`, `kind` `debt`, `title` the miss, `source_id` the path plus rule.
3. Pipe JSON lines to `node development/intake/scripts/emit-findings.mjs --root .`.
4. Stop. Full chain starts at `request`.

## Memory

Areas done, next area, last emitted fingerprints.

## Config

Job key `clean_code`: `schedule`, `areas`, `scan_check`, `exclusions`.
