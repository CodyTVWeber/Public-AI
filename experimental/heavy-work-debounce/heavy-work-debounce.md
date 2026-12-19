# Heavy-work debounce

Experimental. Opt-in. Not a `rules/` floor. Isolate only the heavy slice of AI work (browser runs, deep sweeps, cloud agents, multi-step batches). Cheap and quick asks stay instant: no debounce friction.

Timers live in deterministic code and queues outside the prompt. Never hold a wait in model state.

## Levers

| Lever | Mechanism | When |
|---|---|---|
| Buffered bot-to-bot | Non-priority / buffered messaging plus a scheduled sweep | Producer bot posts work; consumer drains on schedule |
| Shared queue + quiet window | Filesystem queue, trailing-edge quiet window, completed-ID tombstones | Burst wakes and completed-item resurrection |
| Explicit go gate | One-line human or intake "go" before heavy interactive dispatch | Interactive heavy turns only |

## Classification

| Class | Examples | Path |
|---|---|---|
| Cheap | Short answer, local file read, small edit, status check | Instant. Skip every lever |
| Heavy | Browser automation, deep codebase sweep, cloud agent spawn, multi-step batch | Apply levers |

## Queue script

`scripts/heavy-work-debounce_queue.mjs` reads a queue file (JSONL or `id timestamp` lines), drops tombstoned and duplicate ids, and emits JSON with `status` of `empty`, `waiting`, or `ready`.

| Flag | Role |
|---|---|
| `--queue FILE` | Pending items |
| `--tombstone FILE` | Completed ids (one per line) |
| `--quiet-seconds N` / `--quiet-minutes N` | Trailing-edge quiet window |
| `--now ISO\|epoch` | Fixed clock for tests |
| `--mark-done` / `--commit` | Append ready ids to the tombstone file |

Exit: `0` ready · `1` waiting · `2` empty · `3` usage / bad input.

Box hosts: copy or symlink the script into `/workspace/public-ai-scripts/`.

## Pilot shape

One async / queue bot plus one heavy interactive bot. Queue bot owns enqueue, sweep, and tombstones. Interactive bot runs only after quiet-window ready and an explicit go.

## Enforcement

Review only for protocol adherence. The queue script's tests gate script behavior. `lint-docs.sh` still enforces Current vs Dated on the Markdown.
