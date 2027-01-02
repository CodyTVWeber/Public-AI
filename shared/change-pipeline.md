# Change pipeline

Boundary: [Flow](../development/chains/README.md#flow). A request to make a change runs [request](../development/request/SKILL.md), then align through deploy. Monitor is out of scope. A shorter span runs only when the user names it. An existing request: align starts from it.

Repo default chain and UI proof depth come from `.ai/verify.json` (`profile`, `ui_verify`), resolved by [verify-change_resolve.sh](../development/build/verify-change/scripts/verify-change_resolve.sh). `.mr-size` stays PR slicing and risk only. An explicit user request ("run full verify", `/align-to-monitor`, or a named shorter chain) overrides the repo default for that run. Declaration detail: [verify-change_repo-declaration](../development/build/verify-change/references/verify-change_repo-declaration.md).

Stage depth (AI and human evidence) scales by [tier-depth](tier-depth.md) from `classify-tier` plus fast-track eligibility (`fast` / `low` / `medium` / `high`). Deterministic hooks/CI and post-merge monitor stay on at every depth.

| Work | Run |
|---|---|
| A small eligible change | [fast-track](fast-track.md): `fast-track.sh` prints eligible → implement → scripts plus CI → merge. Skips align, plan, multi-critic review, watch. Still runs every deterministic check and post-merge monitor. Depth `fast` in [tier-depth](tier-depth.md) |
| A change (including a small one that is not fast-track) | Repo `profile` default from resolve (`app` → [rapirvwdm](../development/chains/rapirvwdm/SKILL.md) / [apirvwdm](../development/chains/apirvwdm/SKILL.md); `docs` and `static-site` use the shorter `default_chain`). Absent declaration → `app`. An existing request: [apirvwdm](../development/chains/apirvwdm/SKILL.md) starts at align when the profile is `app` (long name: [align-to-monitor](../development/chains/align-to-monitor/SKILL.md)). Depth from [tier-depth](tier-depth.md) |
| Outcome is still open | [discover](../development/plan/discover/SKILL.md) or [align](../development/plan/align/SKILL.md). Align's first move is request when none exists, then the repo default chain |
| No request yet | [rapirvwdm](../development/chains/rapirvwdm/SKILL.md) when profile is `app` (or absent); otherwise the resolved `default_chain` |
| User named a shorter chain | That chain. [pirvwdm](../development/chains/pirvwdm/SKILL.md) is plan through deploy (monitor out of scope) |
| Priced engagement | [outcome-billing](../engineering/outcome-billing/README.md) before `request`. Discovery, gap grades, and the estimator write `fixed_bill_usd` (`estimated`) into contract formation. `request` starts only after that contract is formed. `write-plan` and `implement` do not estimate or assemble that price |

## Pipeline profiles

| `profile` | Default chain | `ui_verify` | Notes |
|---|---|---|---|
| `docs` | align → plan → implement → review → verify (+ watch when `ci` is not `local`) | `none` | Docs, rules, notes. Skips `verify-ui`, `review-ui`, `deploy`, `monitor`. Docs-only verify: `kinds: []`, concise PR body, no behavior change |
| `static-site` | align → implement → verify (+ watch when `ci` is not `local`) | `lite` | Static HTML/CSS/assets, no backend telemetry. Skips `deploy` and `monitor` |
| `app` (default) | align → plan → implement → review → verify → watch → deploy | `full` | Live apps with backend/CI/prod. Monitor is out of scope |

## Testing strategy

The request `## Testing Strategy` is the starting test input for every later stage. Each stage extends that list.

| Stage | Starts from |
|---|---|
| align | the request, then further human alignment. UI screens and states on the request are the UI scope |
| write-plan | Verification / Test layers, including UI leaves when present. Split medium and high work per the [graceful approach](graceful-change.md) |
| implement | ATDD rows and the TDD loop. Unit leaves stay general until a seam exists |
| review | the diff against that list. A UI block selects review-ui |
| verify | proof claims, including UI leaves when present. Medium and high: [recoverable-change](recoverable-change.md). Capture volume: [tier-depth](tier-depth.md#ui-evidence) |
| watch | gates named there |
| deploy | rollback and ops leaves when present |

How deep each stage goes: [tier-depth](tier-depth.md).

- A read, a review, or a memory note is not a change ([delegate-work](delegate-work.md))
- Code, tests, hooks, and rules are a change, however small
- Docs, knowledge, or model work: each fold reports net words ([edit-reduce-add](edit-reduce-add.md#fold-findings)); one compress pass (merge, generalize, delete resolved items) runs before review, and again whenever `growth-check.sh` over the run's snapshot exits 1
- A method skill (`speed-up`, `tdd`, `easy-to-change`) works inside the run. It does not replace the run
- Each station is its own skill. A chain names an intended flow and adds no steps. Any subset or order of those skills is valid.

## Learn from significant events

Any station can raise one. The same turn, propose learnings with [learn](../repo/learn/SKILL.md); the run keeps going.

| Event | Example |
|---|---|
| Human makes a significant decision | Picks against the recommendation; adds or changes a requirement |
| Human makes a significant change | Rewrites or reverts the agent's work |
| A later station catches an earlier miss | Review finds what implement passed; watch finds what review passed |
| A station fails | Pipeline, deploy, or monitor verdict |

- Propose: what happened, root cause, generic rule, destination. No person, employer, or product names
- Apply only what the human picks, per learn's safety tiers. No pick yet → nothing is written
- Correction, disagreement, frustration, rework: [frustration-fix-agent](frustration-fix-agent.md) still applies at once

## After `Aligned: yes`

Align is the human's go. The run then does every agreed deliverable (the whole `spec.md` scope, not the first slice) through its remaining phases, and merges per repo policy ([commit-and-ship](commit-and-ship.md)).

- Never end a turn asking go/no-go, "review and mark ready", or "start the next deliverable"; a draft PR or finished slice is a checkpoint, not a hand-back
- A PR/MR that goes draft → ready is announced by a script, never by hand: [mr-notify](mr-notify.md)
- Plan slices cover all agreed deliverables; the run ends when each is done or a stop below holds
- Stop only for: a real blocker ([bias-to-action](bias-to-action.md#ask-only-on-a-real-blocker)), a required approval the repo or tier demands ([agent-stops](../repo/ai-risk/rules/agent-stops.md)), or an action only a human can do (meeting, access, account)
- A client change that publishes production on merge stays unmerged while it calls a server change that is not deployed
- A human-only action stops that thread only; keep the rest running and name it in `Your move:`
- `Your move:` never ends a phase still running. Start [watch](../development/ship/watch/SKILL.md) the turn the PR/MR is open and verified, unasked; event-driven watch stays through every `Your move:` turn until merged, closed, or `max-time` (never ends at held, ready, or waiting on checks). Before ending a turn, every named phase has run, is running, or is blocked on a named human action
