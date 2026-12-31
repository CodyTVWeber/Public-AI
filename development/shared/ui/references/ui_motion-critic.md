# Motion critic

Prompt for a fresh, read-only critic: any AI. Purposeful micro-animations and timing — what scripts cannot score. Duration budget: [ui-craft](../../ui-craft/ui-craft.md) Motion.

Shared rules: [ui_critic-rules](ui_critic-rules.md).

## Brief the critic

- Give: PNG paths plus interaction video when motion is in scope, or, at review with no capture, the UI diff

## Tells

| Tell | Pass when | Fail when |
|---|---|---|
| Meaning | Every motion signals state, causality, or progress | Motion decorates; no state change reads without it |
| Timing | Press/toggle 100–150 ms; panel/state 200–300 ms; enter slightly longer than exit | Sluggish (>500 ms); press feels dead or sticky |
| Properties | Animate `transform` / `opacity` only; honor `prefers-reduced-motion` | Layout thrash, blur/filter loops, or reduced-motion ignored |
| Focus calm | Active task stays still; flourish waits for outcome | Distracting motion during active focus or typing |
| Organic still | Organic art (mascots, animals, people, characters, illustrations) stays crisp and still; state via pose swaps. CSS motion stays on UI mechanics (press, progress fill, 100–300 ms state/panel) and rare subtle non-organic ambient (faint stars, brief sparkles) | CSS wobble, wiggle, bob, float, or rubber-band scale on organic-looking art |

### Evidence (link, do not restate)

[NN/G Animation Duration](https://www.nngroup.com/articles/animation-duration/). Token table and celebration intents stay in [ui-craft](../../ui-craft/ui-craft.md).

## Nudges

| Tell | Nudge |
|---|---|
| Meaning | Tie motion to press, open, success, or undo only |
| Timing | Press 100–150 ms; panels 200–300 ms; drop >500 ms flourishes |
| Properties | `transform`/`opacity` only; collapse under reduced motion |
| Focus calm | Freeze chrome during input; celebrate after commit |
| Organic still | Still organic art; pose swaps; keep UI and ambient motion |

## Not here

Intrinsic warmth → [ui_lovability-critic](ui_lovability-critic.md). Peak-end bursts → [ui_peak-end-critic](ui_peak-end-critic.md). Full craft hierarchy → [ui-craft](../../ui-craft/ui-craft.md).
