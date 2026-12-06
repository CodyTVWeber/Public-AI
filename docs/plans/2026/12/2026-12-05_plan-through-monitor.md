# Plan through monitor

An agreed change runs plan through monitor. The name of that run is `pirvwdm`.

- AC-1: `phases=pirvwdm` lists plan, implement, review, verify, watch, deploy, and monitor. A run with no phases named still stops at watch.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `pir-args.sh` with `phases=pirvwdm` lists deploy and monitor, and a bare run stops at watch | script |
