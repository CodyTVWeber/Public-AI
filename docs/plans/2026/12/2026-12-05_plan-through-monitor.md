# Plan through monitor

`pirvwdm` is the named plan-through-monitor chain. A change that is not named runs `apirvwdm`.

- AC-1: `phases=pirvwdm` lists plan, implement, review, verify, watch, deploy, and monitor. A run with no phases named still stops at watch.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `chains_args.sh` with `phases=pirvwdm` lists deploy and monitor, and a bare run stops at watch | script |
