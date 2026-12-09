Date: 2026-12-08

## Proof

PR: https://github.com/CodyTVWeber/Public-AI/pull/83

`morning-brief_verify.sh` plants a deploy-tree mismatch and asserts `check.sh` prints `check:` plus a reason and exits 1 (AC-3). It scans `life/morning-brief` example and fixture JSON for identity names, coordinates, a printer of a real device, and household keyword lists (AC-6).

`try-it.sh` clones this branch, runs `calendar-write.mjs` on `fixtures/sample.ics`, then `brief.mjs --source fixture --no-print`, and prints each command with its output.
