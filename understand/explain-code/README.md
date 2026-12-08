# explain-code

Animated HTML for a hard bug or path. Steps: [explain-code.md](explain-code.md).

Install: link this folder into your agent's skills dir ([vendor paths](../../repo/ai-setup/README.md#vendor-paths)).

```
/explain-code <path to plan/investigation doc, or describe the bug>
```

## Why this exists

Built out of a real incident: an optimistic-cache rollback bug in a React Query app where a
wholesale `onError` rollback was clobbering sibling mutations' successful writes. A plain-text
explanation of "onMutate snapshots the whole array, onError replaces the whole array" didn't land.
Seeing it animate, side by side with the fix, did. Two misses from that draft are steps in
[explain-code.md](explain-code.md):

1. The first draft dramatized the scenario ("10-15 tasks") instead of checking the real limit
   (`BUCKET_LIMIT = 3` in that codebase). The visualization overstated the bug's blast radius.
2. The first draft had a silent JS bug (a DOM id prefix mismatch) that killed the animation on the
   first status update, with no visible error. It looked stuck until traced by hand.

## Templates

[`templates/explainer.html`](templates/explainer.html) — the scaffold the skill fills.

## Example

[`example/task-rollback-storm.html`](example/task-rollback-storm.html) — the worked example: a
bucket-submit rollback with 3 concurrent task completions (that app's `BUCKET_LIMIT`), one failing
after the other two succeeded. Open it in a browser.
