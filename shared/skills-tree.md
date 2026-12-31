# Skills tree

Inherits [business-capability-structure](business-capability-structure.md): spoken domains at the pack root, nested folders narrower, agents lift and never sink. Placement of rules and checks follows the parent count ([business-capability-structure](business-capability-structure.md#dry)). Names domains, nodes, and edges only.

| Domain | Nodes |
|---|---|
| `development` | `request` · `plan` · `build` · `review` · `ship` · `shared` · `chains` · `intake` (each holds skills) |
| `repo` | repo guardrails, risk tier and merge policy; `learn`: lookback adapters → harvest → skill; `automations`: per-repo automation config schema and validator (not a skill) |
| `understand` | explain (`explain-code`, `explain-steps`, `flow-diagram`), search, track |
| `writing` | outbound text, recorded speech |
| `life` | personal planning, household |
| `engineering` | design and debugging method; `outcome-billing`: price before the contract; `work-telemetry`: append-only actuals for dual-cost rollups; `intern-train`: four intern steps; `dead-code`: unreachable, unused, dangling, test-only prod, unused deps |
| `experimental` | in development; not linked by `--skills all` |

- `request` is the first pipeline stage: triage (dedupe, classify, rank), one yes, then one request, then `align`. `plan` holds `align` → `write-plan`. No request → `request` creates one; align's first move does the same
- `intake` admits signals. Sub-intakes `intake-logs`, `intake-bugs`, `intake-ci`, `intake-repo-issues` print a signal. A bug writeup plus Evidence is required ([bug-repro](bug-repro.md)). A full recreate routes to `plan`. A thin issue routes to `align`. Greenfield writes `index.html`, `app.css`, and `app.js` before either route. `intake-repo-issues` emits one window digest per repo, not one signal per issue
- Edges: sub-intakes → `intake`; admitted signals and messy human sources → `request` (triage + create); `chains` → `plan`, `build`, `review`, `ship`; `review`, `ship` → `build/verify-change` (proof); `review` also holds `contract-review` (fixed-fee packet; not a code stage); `code-review` is the slash alias for `review-code-quality`; `development` → pack `shared/` and domain-local rules beside the skill or check that loads them
- `outcome-billing` feeder → `estimate-calibrate` and `contract-pipeline`; `outcome-gate` → `request` only after the contract is formed; `rapirvwdm` after that gate is product delivery and does not estimate or assemble `fixed_bill_usd`
- Scheduled or triggered agent automation rules sit with the domain skill that owns the work (`<skill>/references/cursor-automation.md`). No `automations/` folder. Cross-automation workers, ladder shape, PR storage, notify: [automations](automations.md); the job file links it and does not restate it. Ship `watch` owns scheduled PR babysit (`watch-mr-pipeline` alias → [Scheduled mode](../development/ship/watch/watch.md#scheduled-mode))
- Bundles (manifest `bundles`, e.g. `assistant`) cut across domains; members stay in their domain folder ([CATALOG](../CATALOG.md#bundles))
- Skill name = directory name = frontmatter `name`. The parent path is not part of the name
- File names start with the full skill name: [file-naming](file-naming.md)
- Each group folder has a `README.md`: one line per child; `start-here` stays at the top (router, not a domain)
- `development/shared/success`: shared predicate; callers are `build/verify-change` and `ship/monitor`
- `development/shared/{ui,ui-craft,ui-interaction,ui-config,ui-lovability}`: UI bars + per-app config + composable lovability critics (`critics` opt-in); callers are `plan/ui-design`, `build/implement`, `build/verify-ui`, and `review/review-ui`. `plan/ui-design` owns design decisions; `discover` and `align` call it, `write-plan` and `implement` fall back to `ui-design quick`
- Lift candidate: `chains/plan-implement-review/scripts` (used by `plan`, `build`, `ship`)
- Moves are their own commit; `shared/check-links.sh` must pass after
- Enforced by: review; `check-links.sh`, `check-skill-catalog.sh`