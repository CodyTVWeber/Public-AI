# Flywheel framing

Date: 2026-12-01
**Branch:** `cursor/flywheel-framing-58a5`
**Status:** implemented

## Context

Read from: `origin/main` `17d220fed9df75375f292fe75b5c91f87ed7a96f`.

The front door tells Public AI as seven skills on a factory line. The person confirmed a different telling: a flywheel. An idea comes in, the stages make the change, results come out, and those results feed the next turn. Stage names and order stay Align, Plan, Implement, Review, Verify, Watch, Monitor.

`assess.sh`: size small, vagueness low. Align is in the run because the person asked for it. `Aligned: yes`. Confirmed by: user. Ticket: none.

## Terms

| Term | Meaning |
| --- | --- |
| Flywheel | The whole system. Input, change, result, and that result is the next input |
| Stage | Align, Plan, Implement, Review, Verify, Watch, or Monitor |
| Front door | Root README, start-here, and `the-line.svg` |
| Result | Proof, a green pull request, and the monitor reading. It re-enters the next turn |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Telling | One flywheel. Results feed the next turn | A factory line that ends at Monitor |
| Stages | Same names, same order | Renaming stages to match a wheel |
| Where the words land | Front door, development overviews, chain introduction | Every procedure skill |
| Picture file | Keep `the-line.svg`. Draw the wheel in that file | A second picture file |
| After verify | Watch the pull request until CI is green | A production monitor window |

## Why this approach

The stages are already one turn of work. The front door is the page a person reads first, so the telling belongs there and in the short overviews that introduce those stages. Procedure skills keep their steps, so the turn order inside the wheel stays checkable by the same scripts.

## Concrete steps

1. `README.md`. Title stays. Opening: an idea enters the flywheel and the result comes back around. Section heading `The flywheel`. One turn is Align, Plan, Implement, Review, Verify, Watch, Monitor. State the four beats: idea in, stages make the change, results out, results feed the next turn. A failing check returns to Implement. Point the picture at `the-line.svg` with alt text that names the flywheel. Commands section: the stages, one at a time. `/apirwm` closes the turn.
2. `skills/start-here/SKILL.md`. Same beats. `/idea-to-production` is one full turn. The routing table says wheel, turn, and stage. The idea takes a full turn.
3. `the-line.svg`. Seven stages on a ring, in order, with the return from Monitor to Align labeled as the result feeding the next turn. A failing check still points back to Implement. Footer keeps `/idea-to-production` and `/apirwm`.
4. Overviews, first lines only, tables of skill names stay:
   - `skills/README.md` development row: one turn of the flywheel
   - `skills/development/README.md`
   - `skills/development/plan/README.md`: the idea enters here
   - `skills/development/build/README.md`: the change is made here
   - `skills/development/review/README.md`: a miss returns to Implement
   - `skills/development/ship/README.md`: the deployed result is the next input
   - `skills/development/chains/README.md`: one turn, and shorter ranges
5. `skills/development/chains/plan-implement-review-watch/plan-implement-review-watch.md`. Opening paragraph only: the orchestrator drives one turn of the flywheel, stage order stays, the result feeds the next turn. `SKILL.md` is a symlink. Leave the phase tables.
6. `skills/development/chains/plan-implement-review/README.md`. First sentence only: that stretch sits on the flywheel. Leave the install steps.

## Risks

- (non-blocking) The picture file name stays `the-line.svg` so existing links keep working

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- Procedure steps in align, plan, implement, review, verify, watch, and monitor
- Command names, letter aliases, and `skills/CATALOG.md`
- Dated plans
- A production deploy

## Acceptance criteria

- AC-1: The root README describes one flywheel: an idea comes in, the stages make the change, results come out, and those results feed the next turn
- AC-2: start-here, the picture, and the development overviews use that same telling
- AC-3: Stage names and order stay Align, Plan, Implement, Review, Verify, Watch, Monitor
- AC-4: Procedure skill steps stay as they are
