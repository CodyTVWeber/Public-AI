# Perceived wait

Real speed can't or needn't improve → cut the wait the user feels. Batching only pays at high volume: [batching](batching.md). Screen states: [ui-interaction](../../../development/shared/ui-interaction/ui-interaction.md).

| Wait | Pattern | Risk | Verify |
|---|---|---|---|
| < 100 ms | None | Spinner flash on a fast response | No indicator shown |
| < 1 s | Subtle spinner or pressed state, shown after a short delay | Flicker; no feedback on tap | Feedback within 100 ms of input |
| 1-10 s | Skeleton in the content's shape; progress with named steps; optimistic UI | Fake progress that stalls or jumps; optimistic rollback surprises | User-perceived time; rollback path tested |
| > 10 s | Explainer or useful content while waiting; background job plus notify; let the user keep working | Lost job on navigation; notification never arrives | Abandon rate; job survives reload; notify delivered |

- Progress reflects real work. No timer-driven bars
- Optimistic UI: show the failure and restore state on rollback
- Measure time to feedback and time to done separately
