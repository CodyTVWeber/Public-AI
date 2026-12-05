# App startup and bootup

| Symptom | Technique | Verify |
|---|---|---|
| Unknown cost | Per-phase timestamps; print a sorted table | Table sums to wall time within noise |
| Everything loads before first use | Lazy-load or defer to first call | Time to first ready |
| Work at start not needed to serve | Move to background after ready | Ready time; the work still completes |
| Many small config or file reads | Read once, keep in memory | Syscall or I/O count |
| Cold cache every start | Persist cache keyed by input hash | Second start time |
| Heavy framework scan or reflection | Narrow the scan; precompute at build | Phase time |
| Eager connections (db, queues) | Open on first use, or pool warm in background | Ready time; first-request latency not worse |
