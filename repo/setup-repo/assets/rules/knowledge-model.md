# Knowledge model

One model, many views. Knowledge spanning several artifacts (docs, contracts, plans, specs, diagrams) lives in one model; every artifact is generated from it. [source-of-truth](source-of-truth.md) at artifact scale.

## Build

- Entities: typed records, stable ids, never renamed silently
- Relations: id refs with declared cardinality (`1:1`, `1:N`, `M:N`)
- Rules: functions over the model, not prose
- Views: markdown, HTML, PDF, diagrams, skins, viewer; each a pure function of the model
- Two artifacts holding one fact → lift it into the model. Never hand-edit a view; change the model or generator, rebuild. Skins never change words, ids, or anchors

## Click through
- Every mention of an entity links to its page; every page lists back-links
- Diagram nodes and edges link to the entity they show
- Relative links, so `file://` and HTTP both work

## Check

A script decides each ([deterministic-checks](deterministic-checks.md)); gate is 0 on all.

| Check | Fails on |
|---|---|
| Refs | Dangling, duplicate (breaks cardinality), unused anchor |
| Links | Broken link, missing back-link |
| Build | Second build differs from first |
| Model rules | Any rule returns a violation (test with `node:test`) |

## Reference and next

Implementation: [contract-pipeline](../development/contract-pipeline/). Diagram view kit: [flow-diagram](../understand/flow-diagram/SKILL.md) (`ref` / `href` on nodes and edges).

Kit not extracted: one load site here (the second use is outside this repo), code tied to contract-pipeline, which imports nothing from `shared/`. Extract to `shared/knowledge/` when a second in-repo consumer or an install path for shared `.mjs` exists:

| Lift | Keep behind |
|---|---|
| `relations.mjs` core | `requirementNodes`, default relations |
| `ref-ui.mjs` | theme-variable contract (`--bg --card --line --fg --muted --ok --hard`) |
| Back-link and idempotent-build checker | from `web/check.mjs` |
