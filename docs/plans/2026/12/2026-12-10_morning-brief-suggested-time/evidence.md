Date: 2026-12-10

## Proof

PR: pending

`morning-brief_suggested-time.sh` greps `SKILL.md` for `suggested_time` and the enum, then writes a fixture PDF and asserts every `fixtures/sample-brief.txt` line.

`try-it.sh` clones this branch, runs `brief.mjs --source fixture --no-print`, and checks those labels.
