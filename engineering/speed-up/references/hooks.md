# Hooks

Git and agent hooks run on every event: latency is felt each time.

| Symptom | Technique | Verify |
|---|---|---|
| Hook scans the whole repo | Scan staged or changed files only | Time on a one-line change |
| Slow check on every event | Fast check inline; slow check in CI or pre-push | Latency budget test passes |
| Hook spawns many tools | One pass over the input; fewer spawns | Spawn count |
| Hook can hang | Explicit timeout; choose fail-open or fail-closed on purpose | Timeout fires in a test |
| Same event fires many hooks that redo work | Share the parsed result; one scanner for all | Work done once |
| Event bursts (saves, edits) re-run the hook | Debounce with a max-wait ([batching](batching.md)) | Runs per burst |
| Budget drifts back | Latency budget in a test: a tiny change must clear it | Test fails past budget |

Worked example: `repo/install-hooks.test.sh` budgets; rule in [tests](../../../shared/tests.md#speed).
