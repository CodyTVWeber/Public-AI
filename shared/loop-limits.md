# Loop limits

Every loop or self-paced skill has an end time. Unbounded only after the user says `forever` twice.

| Skill | Arg | Default |
|---|---|---|
| `watch` (incl. scheduled / `watch-mr-pipeline`) | `max-time=` | `8h` |
| `deploy` | `max-time=` | `2h` |
| `monitor` | `window=` | `1h` |
| `discover` test rounds | `rounds=` | `3` |
| `discover quick` voice (mode B) | `max-time=` | `20m` |
| `request` triage read-back | `rounds=` | `3` |
| `check-work`, fix loops | rounds | skill's round cap |
| `contract-review` | rounds | `5` |
| Coverage before simplify (`check-coverage` gap loop) | tries | `3` |

- Format `<n>s|m|h|d`. Clock starts at the skill's first tick. Only the human raises it; the agent never does
- At the limit: stop, report state and what is still pending, never reschedule. A wakeup after the limit: one read-only check, end
- Loop scripts refuse an absent, zero, or `forever` duration (`window.sh --duration`; `--forever-confirmed` only after both statements)

## Forever

`max-time=forever` or `window=forever` is honored only when both hold:

1. Original request says it (`chains_args.sh` → `forever_requested: true`)
2. Orchestrator asks once, "forever = no end time, confirm?", and the user explicitly confirms

- One mention, a yes without the original, or any other wording → use the default, say so in one line
- Record both: `chains_state.sh set forever_original=yes forever_confirmed=yes` (`status` → `forever_ok`). A skill run alone records them in its first report line
