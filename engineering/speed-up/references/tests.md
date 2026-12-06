# Tests

Suite shape and budget: [tests](../../../shared/tests.md#speed). Test count is rarely the problem; delete only true duplicates.

| Symptom | Technique | Verify |
|---|---|---|
| One file dominates | Time per case; find the setup or hang inside it | Per-case times; long pole moves |
| Timeouts or retries in a passing run | Fix the failing setup; the retry hid it | Zero retries |
| Fixture (repo, db, container) rebuilt per case | Build once, copy a template per case (`cp -R`) | Setup count 1; cases still isolated |
| Stub executables on `PATH` per case | Exported shell functions, or one shared stub | Spawn count |
| Real clock waits | Fake clock, or interval tunable by env var | No `sleep` in hot path; production default unchanged |
| Pure decision boots an app, server, browser, or database | Call the function | Case time in ms |
| Independent files run serially | Parallel runner; exclusive-resource groups stay serial | Pass count equal; no new flakes over 10 runs |
| Slow tier slows every edit | `--fast` plus an explicit slow list | Fast tier time; slow tier still runs in CI |
| Whole suite on a one-file change | `repo/run-all.sh --changed <base>` | Selected tests pass; the bare `repo/run-all.sh` and the test-time gate stay the full suite |
| Timings flaky | Capture on an idle machine; parallel load inflates them | Same value twice, within noise |
