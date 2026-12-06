---
name: speed-up
description: Make a script, test suite, app startup, CI pipeline, build, or hook faster without changing behavior. Use when something is slow, over a time budget, or the user says speed up, faster, or long pole.
argument-hint: "[target]"
---

# Speed up

Measure, classify, fix the biggest unit, re-measure, lock. Never tune a guess. This procedure sits inside [change-pipeline](../../shared/change-pipeline.md). It does not replace that run.

1. **Measure.** Time every unit (file, stage, step, startup phase). Sort. The long pole is the unit that sets wall time; wall time is not the sum of parts when work runs at once
   - Note machine load; take baselines on an idle machine, or the per-unit min of 3 runs when it never idles. Parallel load inflates timings and makes gates flaky
   - Name a cause only after measuring it; a guess ("real sleeps") sends the fix to the wrong place
2. **Classify** each slow unit's cost:

   | Class | Sign |
   |---|---|
   | Broken or hung | Timeouts, retries, failing setup |
   | Real wait | `sleep`, poll interval, backoff |
   | Process spawns | `jq`, `git`, subshell, or stub executable per step |
   | Repeated setup | Fixtures, repos, containers, installs rebuilt per case |
   | Serial independent work | Units that share nothing run one by one |
   | Network or cold cache | Downloads, first-run work |
   | Plain compute | CPU bound after the rest is gone |

3. **Fix by class, cheapest first.** Symptom → technique → verify, per area:

   | Area | File |
   |---|---|
   | Scripts | [scripts](references/scripts.md) |
   | Tests | [tests](references/tests.md) |
   | App startup | [startup](references/startup.md) |
   | CI pipelines | [ci](references/ci.md) |
   | Deployments | [deployments](references/deployments.md) |
   | Database queries | [database](references/database.md) |
   | Builds, installs | [builds](references/builds.md) |
   | Hooks | [hooks](references/hooks.md) |
   | Local dev loop | [dev-loop](references/dev-loop.md) |
   | API, network calls | [network](references/network.md) |
   | Batch, debounce, cache by latency, cost, freshness | [batching](references/batching.md) |
   | Real speed can't or needn't improve: perceived wait | [perceived-wait](references/perceived-wait.md) |

   - Fix the broken unit
   - Sleep → readiness poll, fake clock, or tunable interval
   - Spawns → one `jq` program, exported shell functions instead of stub binaries, fewer `git` calls
   - Setup → build the fixture once, copy it (`cp -R` of a template)
   - Batch repeated calls ([batching](references/batching.md)); cache by input hash; skip unchanged paths
   - Parallel for independent units. Bash 3.2 has no `wait -n`: poll `jobs -rp`
   - Fast tier + slow tier (`--fast` plus a slow list); lazy-load or defer at startup
4. **Keep behavior identical.** Same assertions and outputs. Count assertions before and after
   - Test count is rarely the problem. Delete only true duplicates
5. **Re-measure.** Report a before/after table per unit plus total
6. **Lock it in.**
   - Per-unit baseline file; a check fails on growth past max(%, absolute) margins, normalized by machine factor (median current/baseline) so load and slow hardware pass
   - New units capped; raise a baseline only in the same diff
   - Latency budgets for hooks
   - Worked example: `repo/check-test-time.sh` and `repo/run-all.sh --timings`; budget rule in [tests](../../shared/tests.md#speed)

Report: table of unit, before, after, class fixed; total; assertion count before and after; baseline file changed.
