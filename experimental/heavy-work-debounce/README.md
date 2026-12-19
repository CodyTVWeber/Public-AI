# Heavy-work debounce (experimental)

Opt-in isolation for costly AI turns. Protocol: [heavy-work-debounce.md](heavy-work-debounce.md).

| File | Kind | Role |
|---|---|---|
| [heavy-work-debounce.md](heavy-work-debounce.md) | Current | Protocol and levers |
| [scripts/heavy-work-debounce_queue.mjs](scripts/heavy-work-debounce_queue.mjs) | Current | Trailing-edge quiet window + tombstones |
| [2026-12-19-heavy-work-debounce-experiment.md](2026-12-19-heavy-work-debounce-experiment.md) | Dated | Hypothesis and pass/fail criteria |

Install by hand: `ln -sfn <path-to-this-repo>/experimental/heavy-work-debounce ~/.agents/skills/heavy-work-debounce`

Box hosts may copy or link `scripts/heavy-work-debounce_queue.mjs` into `/workspace/public-ai-scripts/`.

A skill moves to its domain folder when it joins the default set.
