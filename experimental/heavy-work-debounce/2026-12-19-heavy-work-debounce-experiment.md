Date: 2026-12-19

## Hypothesis

Timers for heavy AI work belong in deterministic code and filesystem queues outside the prompt, matching production trailing-edge debounce patterns. Prompt-held waits fail under burst traffic and resurrect completed items.

## Pilot design

Generic two-bot shape:

| Bot | Role |
|---|---|
| Async / queue | Accepts buffered heavy intents, appends to a shared queue, runs the quiet-window script on a schedule, writes tombstones after success |
| Heavy interactive | Runs browser, deep sweep, cloud agent, or multi-step batch only when the queue script returns `ready` and a one-line go gate fires |

Cheap asks on either bot stay outside the queue.

## Pass / fail (check 2026-12-26)

Pass when all hold on the pilot bots:

- Lower share of usage on heavy turns versus the week before the pilot
- Fewer duplicate heavy turns for the same item id
- Zero resurrected completed items (tombstone hits stay filtered)
- No noticeable friction on quick asks

Fail / revert when the levers are noisy, ignored, or slow cheap asks.

## Related

- Protocol: `experimental/heavy-work-debounce/heavy-work-debounce.md`
- Script: `experimental/heavy-work-debounce/scripts/heavy-work-debounce_queue.mjs`
