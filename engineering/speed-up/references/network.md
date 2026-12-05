# API and network calls

Batching, caching, and freshness trade-offs: [batching](batching.md).

| Symptom | Technique | Verify |
|---|---|---|
| Sequential independent calls | Issue at once, bounded concurrency | Wall time = slowest call |
| Many tiny calls to one service | Bulk endpoint or batch | Call count; p95 |
| Same call repeated | Cache with a TTL; coalesce in-flight duplicates | Hit rate; data age at read |
| New connection per call | Keep-alive, connection reuse | Connect and TLS time per call |
| Large payloads | Request only needed fields; compress; paginate | Bytes; time |
| Slow dependency stalls everything | Timeout plus bounded retry with backoff and jitter; fail fast | p99 under a slow dependency |
| Retry storm | Backoff, cap, jitter; do not retry non-idempotent calls blindly | Retry count under failure |
| Rate-limit waits | Batch, cache, or queue; respect the limit with a token bucket | 429 count |
| Cold DNS or auth round trip per call | Cache the token or lookup until expiry | Calls without the extra round trip |
