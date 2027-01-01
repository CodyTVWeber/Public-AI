# Local stack

Rule for building and running a multi-service app locally from fresh clones. Each row is a cause of past overruns.

| Step | Do | Never |
|---|---|---|
| Build to run | Skip tests and coverage gates with the build tool's own skip options. Tests belong to verify, not to the build that feeds a run | A default build that runs tests and trips a coverage gate |
| One build owner | One script runs every build, one log per app. Before editing a script or input a running job reads: list running jobs, stop or wait for it, then edit, then relaunch | Edit a script while a background build still reads it; leave a stale job running |
| Cloud CLI | The script sets the region and profile itself before the first call; a missing-config error is fixed in the script, not the shell | Rely on ambient shell config |
| Durable home | Scripts, env files, and state live in the stack's own repo or a dot-dir under home | Keep them in `/tmp` or any cache dir an OS cleaner wipes; `/tmp` holds logs and overrun logs only |
| Start and stop | Ship `start` and `stop` as a pair. `start` writes a pidfile per app; `stop` reads it. Or start with the host's `run_in_background` and stop with the host task stop | Start an app detached (`nohup`, `&`, `setsid`) with no stop path |
| Busy port | Pick a free port, or run the project `stop` script | `kill` or `pkill` ([avoid-approval-commands](avoid-approval-commands.md)); stop a process you did not start |
| Readiness | Port probe loop with a timeout, then a health URL read in the script | Sleep and hope |

- Brief for a worker on this task links this file and names the stack's directory; script paths in the brief are never under `/tmp`
- Overrun with a cause in this table → fix the table or its script, not the worker
- Live correction for a worker already past the step: name the row, say "stop X, do Y"
- App boot presets, mocks, and human-first README: [run-modes](run-modes.md)
