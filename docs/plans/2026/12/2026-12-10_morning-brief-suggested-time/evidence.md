Date: 2026-12-10

## Proof

PR: pending

`morning-brief_suggested-time.sh` greps `SKILL.md` for `suggested_time` and the enum, writes a fixture PDF and asserts every `fixtures/sample-brief.txt` line, then greps the styled `--model` PDF for the five enum labels.

`try-it.sh` clones this branch, runs `brief.mjs --source fixture --no-print`, and checks those labels.
