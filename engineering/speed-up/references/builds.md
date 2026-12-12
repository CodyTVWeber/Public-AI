# Builds and dependency installs

| Symptom | Technique | Verify |
|---|---|---|
| Full rebuild after a small change | Incremental or cached build; declare inputs and outputs exactly | Touch one file: only dependents rebuild |
| Serial independent targets | Parallel build up to core count | Wall time; output byte-identical |
| Cold dependency fetch | Local or shared cache; lockfile; install from lockfile only | Offline second install |
| Install repeated per job | Cache by lockfile hash; share between jobs | Install time on a cache hit |
| Unused dependencies | Remove; fewer packages to fetch and link ([dead-code](../../../shared/dead-code.md); Python: deptry, not pipdeptree) | Install size and time |
| Heavy step in the inner loop | Move to a slower tier (CI or pre-push) | Inner-loop time; tier still runs |
| Slow type check or lint over everything | Check changed files for the inner loop; all in CI | Inner-loop time |
