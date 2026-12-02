# Public AI

You bring an idea. The flywheel turns it, and the result comes back around.

## Start here

> [!TIP]
> Say **`/idea-to-production`** and the idea.
>
> That name is one full turn: the idea goes in, the stages make the change, and the result feeds the next turn.

`/idea-to-prod` is the short form of the same turn.

| You want | Say |
| --- | --- |
| Nothing in the wheel yet, and you want it working | `/build` |
| A turn that ends with something shipped | `/deliver` |
| This run to move one stage forward | `/advance` |

Unsure which skill? **[`/start-here`](skills/start-here/SKILL.md)** 🧭 is the explainer for how to interact with this repo.

## The flywheel

Each stage is a skill. A script passes or fails the check. The agent judges only what a script cannot. One turn is Align, Plan, Implement, Review, Verify, Watch, Monitor. An idea comes in. The stages make the change. Results come out. Those results are the next input.

<p align="center">
  <img src="the-line.svg" alt="Flywheel of seven skills: Align, Plan, Implement, Review, Verify, Watch, Monitor. Results return as the next input. A failing check returns to Implement. Stages do not skip." width="100%" />
</p>

A failing check returns to Implement. Review is read-only. Verify puts proof on the pull request. Watch never merges. Monitor is read-only after deploy, and that reading is the next input.

Stage manuals and every other name: [skills/CATALOG.md](skills/CATALOG.md).

## On a machine

| Goal | Do |
| --- | --- |
| Rules on your own machine | [AI-setup](AI-setup/README.md) |
| This turn in another npm repo | `npm i -D public-ai-sync`, then [wire the consumer](packages/public-ai-sync/README.md#wire-a-consumer) |
| Tracked copies / local profile / no npm | `skills/repo/setup-repo/scripts/detect-repo.sh <repo>`, then `bootstrap.sh <repo>` |

Operator manual: [AGENTS.md](AGENTS.md). Rules: [rules/](rules/README.md).

## Commands

The stages, one at a time:

- `/align` (A) — agree the work with the human
- `/ticket` (T) — file the ticket when none exists
- `/plan` (P) — write it down
- `/implement` (I) — make it work
- `/review` (R) — check it against the plan
- `/verify` (V) — prove it on the pull request
- `/watch` (W) — wait for a green pipeline
- `/monitor` (M) — watch the deploy

String the letters to run a turn. `/apirvw` is A through W. `/apirwm` adds Monitor and closes the turn. `/atpirw` adds Ticket after Align.

[![License: MIT](https://img.shields.io/badge/license-MIT-2F9E8F)](LICENSE)
