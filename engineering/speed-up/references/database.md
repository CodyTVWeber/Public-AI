# Database queries

Need a different freshness or batching trade: [batching](batching.md).

| Symptom | Technique | Verify |
|---|---|---|
| Query slow, cause unknown | Read the plan (`EXPLAIN`, with real timing where safe) on production-shaped data | Plan shows the scan or sort that costs |
| Sequential scan on a filtered column | Index the filter and join columns; match column order to the predicate | Plan uses the index; time drops |
| Index unused | Predicate wraps the column in a function or casts; rewrite or index the expression | Plan |
| N+1: one query per row | Join, or one `IN` or batch fetch | Query count per request |
| Many small writes | Batch insert or update; one transaction | Round trips; throughput |
| Deep offset pagination | Keyset (seek) pagination | Time at a late page equals time at page 1 |
| `SELECT *` or wide rows | Select only needed columns | Bytes transferred |
| Connection per request | Pool; size to db capacity, not client count | Wait-for-connection time |
| Pool exhausted or idle-in-transaction | Shorter transactions; no network calls inside one | Pool wait p95 |
| Same read repeated | Cache with a TTL inside the freshness tolerance | Hit rate; data age at read |
| Heavy aggregate per request | Precompute or materialize on a schedule | Read time; refresh lag within tolerance |
| Migration locks a hot table | Expand then contract; batched backfill | Lock wait time |

Verify a speedup never changes results: same rows for the same input.
