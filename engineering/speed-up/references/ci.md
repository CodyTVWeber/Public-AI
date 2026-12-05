# CI pipelines

| Symptom | Technique | Verify |
|---|---|---|
| Stages run in sequence with no dependency | Run at once; declare real dependencies only | Wall time = longest chain |
| Dependencies reinstalled every run | Cache keyed on the lockfile hash | Cache hit rate; install time |
| Full run on a docs-only change | Path filters; skip unchanged paths | Docs-only skips heavy jobs; code change still runs them |
| One slow job sets wall time | Shard, balanced on past timings | Longest shard within 10% of mean |
| Image or artifact rebuilt each run | Reuse by content hash; pull prebuilt | Build step skipped on unchanged input |
| Runner contention | Split queue time from run time | Both numbers in the report |
| Repeated checkout or clone | Shallow fetch; share the workspace between steps | Checkout time |
| Test tier too slow for every push | Fast tier on push, slow tier on merge or nightly | Both tiers still run somewhere |
