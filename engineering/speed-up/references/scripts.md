# Scripts

Symptom → technique → verify. Verify always: same outputs, re-timed as in [speed-up](../SKILL.md).

| Symptom | Technique | Verify |
|---|---|---|
| `jq` or `awk` called per line or item | One program over the whole input | Spawn count drops; output diff empty |
| Many `git` calls for one fact set | One call with a format string or `--stdin` batch | Call count; output diff |
| Subshell per item (`$(...)` in a loop) | Builtins, parameter expansion, one `read` loop | Time at 10x input |
| `sleep` waits for a file or port | Readiness poll with a short interval and a deadline | Time falls to real ready time; deadline still fails loudly |
| Fixed `sleep N` then `tail` waits on a background job | Wait on its exit file or log marker: [wait-until.sh](../../../development/build/verify-change/scripts/wait-until.sh) | Time falls to real job time; failed job exits nonzero at once |
| Independent loop bodies run serially | Background jobs; cap with `jobs -rp` (bash 3.2 has no `wait -n`); collect exit codes | Exit status matches serial run; output order fixed by sorting |
| Same input recomputed | Cache by input hash; skip on match | Second run does no work; changed input recomputes |
| Hung or retrying step | Fix the cause; add a timeout | Zero retries in the log |
