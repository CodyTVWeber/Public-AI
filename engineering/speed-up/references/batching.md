# Batching, debouncing, and freshness

Four axes pick the pattern:
- Volume × wait: how often the action fires, and how long the user happily waits
- Latency need: how fast a response must come
- Per-call cost: spawn, round trip, auth, rate limit, db connection, money
- Freshness: how old data may be at read (staleness tolerance)

Rule: batch, debounce, or cache only when volume is high or per-call cost is high. Low volume and a patient user → none of them.

Rule: batch window + debounce delay + cache TTL, summed along one path, stay under the freshness tolerance.

## By volume and expected wait

| Volume | User's expected wait | Pattern | Spend effort on |
|---|---|---|---|
| Rare, few users (submit a referral or an application) | 10-20 s is fine | None: no batching, debouncing, or caching | Correctness, idempotent retry, [wait UX](perceived-wait.md) |
| Rare | Expects instant | Fix the call itself | Real speed, then [wait UX](perceived-wait.md) |
| High | Any | Per the tables below | Calls per item, p95 |

## By latency need and cost

| When | Pattern | Knobs | Risk | Verify |
|---|---|---|---|---|
| Cheap call, needs instant | Send each; no batching | none | none | p95 latency |
| Costly call, needs instant | Dedupe in-flight duplicates; keep-alive; cache | TTL, dedupe key | Stale hit; one failure shared by all waiters | Call count; p95; data age |
| Costly call, tolerates delay | Batch by size or time window, whichever first; bulk API; write-behind queue | max N, max T ms | Partial-batch failure; lost batch on crash; ordering | Calls per item; p95 incl. window; failed-item handling |
| Bursty input (keystrokes, file watch, webhooks, autosave) | Debounce: trailing edge, with a max-wait | delay, max-wait | Lost last event if the process exits; starvation without max-wait | Calls per burst; time to last-event handling |
| Bursty input, steady progress needed | Throttle: leading + trailing | interval | Dropped middle events | Calls per second; progress cadence |
| Periodic polling | Backoff when quiet, reset on change | start, step, cap | Slow to notice a change after a long quiet | Calls per hour; time to detect a change |
| Many producers, one sink | Queue plus a single batching consumer | queue bound, batch size | Backpressure; unbounded growth | Queue depth; drain time |

Worked example of polling backoff: the MR watch loop, `next_wait_s` in [watch](../../../development/ship/watch/references/watch-changes.md): start 30 s, step 30 s per quiet tick, capped lower while a pipeline runs than when idle, reset to start on any change.

## By freshness

| Tolerance | Pattern | Knobs | Risk | Verify |
|---|---|---|---|---|
| Must be live | No cache, no batch delay; or invalidate on write; or push events instead of polling | invalidation trigger | Invalidation miss; push channel drops | Data age at read max = near zero; missed-event test |
| Seconds | Short TTL cache; small batch window; debounce ≤ tolerance | TTL, window, delay | Sum of delays over tolerance | Data age p95 and max vs tolerance |
| Minutes or hours | Long TTL; stale-while-revalidate; precompute or materialize; scheduled bulk refresh | TTL, refresh schedule | Refresh failure goes unnoticed; stampede on expiry | Data age max; refresh success alert; single refresher on expiry |

## Verify

- Measure latency p95 and call count before and after
- Measure data age at read (max and p95) against the tolerance; sum every delay on the path
- Test the edges: process exit mid-window, one failing item in a batch, out-of-order arrival
