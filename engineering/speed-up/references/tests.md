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
| Whole suite on a one-file change | `repo/run-all.sh --changed <base>` (pack paired tests); consumer named suites via `shared/select-suites.mjs` ([tests](../../../shared/tests.md#change-aware-selection)) | Selected tests pass; bare full run and the test-time gate stay the full suite; main/release stay full |
| Timings flaky | Measure step in [speed-up](../SKILL.md); factor in [tests](../../../shared/tests.md#speed) | Same value twice, within noise |
| Latency budget (hook, startup) fails under load | Time a fixed trivial workload in the same run; scale the budget by it vs an idle reference | Passes under load; a fake slow unit still fails through the same check |
| Security or monitoring agents scan each exec | Spawns are the main cost: count and cut them; benchmark job counts instead of assuming more is faster | Spawn count; wall time per `-j` |
| Runner and files both parallel | Nested parallelism multiplies: cap inner jobs when an outer runner already parallelizes | Process count ≈ outer jobs |
