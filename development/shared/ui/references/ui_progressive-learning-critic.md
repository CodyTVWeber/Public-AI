# Progressive-learning critic

Prompt for a fresh, read-only critic: any AI. Progressive skill and spaced review for learning or skill apps — what scripts cannot score. Full bars: [progressive-learning-review](../../ui-config/references/progressive-learning-review.md).

Shared rules: [ui_critic-rules](ui_critic-rules.md).

## Brief the critic

- Give: PNG paths of unlock trees, review queues, and mastery gates, or, at review with no PNG, the UI diff
- Skip when the product is not a learning or skill product and `critics` omits this id

## Tells

| Tell | Pass when | Fail when |
|---|---|---|
| Mastery gate | Progression needs demonstrated mastery (for example Silver+ at a visible speed/accuracy target); Bronze = tried | One-pass unlock with no mastery bar |
| Spaced return | Passed skills return on expanding intervals (~1 → 3 → 7 days) | Massed drills only; passed skills never return |
| Interleave | Short review sets mix earlier and easily confused skills | Pure linear path; no mixed review |
| Review-as-play | Review is a short real-use check, not an extrinsic XP chore | Review is a quiz skin or points grind beside the skill |

### Evidence (link, do not restate)

Mastery, desirable difficulties, interleaving, spacing, and review-as-play citations: [progressive-learning-review](../../ui-config/references/progressive-learning-review.md). Intrinsic gate pairs with [lovability-usability](../../ui-config/references/lovability-usability.md).

## Nudges

| Tell | Nudge |
|---|---|
| Mastery gate | Require Silver+ before the next unlock |
| Spaced return | Schedule returns at 1, 3, and 7 days |
| Interleave | Mix prior skills into each short review set |
| Review-as-play | Make review a real domain phrase, not XP |

## Not here

Journey bars alone → [ui_journey-progress-critic](ui_journey-progress-critic.md). Peak-end → [ui_peak-end-critic](ui_peak-end-critic.md). Intrinsic warmth → [ui_lovability-critic](ui_lovability-critic.md).
