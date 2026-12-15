# Knowledge model

One model, many views. Knowledge that spans several artifacts (docs, contracts, plans, specs, diagrams) lives in one model; every artifact is generated from it. [source-of-truth](source-of-truth.md) at artifact scale.

## Build

| Part | Rule |
|---|---|
| Entities | Typed records with a stable id; no id reused or renamed silently |
| Relations | Id refs between entities; declare cardinality (`1:1`, `1:N`, `M:N`) |
| Rules | Functions over the model (a script), not prose a reader must remember |
| Views | Markdown, HTML, PDF, diagrams, skins, a local viewer; each a pure function of the model |

- Start from the model, not the first document. Two artifacts holding the same fact → lift it into the model
- Never hand-edit a view; change the model or the generator, rebuild
- Skins and layouts never change words, ids, or anchors

## Click through

- Every mention of an entity is a link to its page; every page lists its back-links (who mentions it)
- Diagram nodes and edges link to the entity they show
- Link relative, so views work from `file://` and over HTTP

## Check

A script decides each; run it, never eyeball it ([deterministic-checks](deterministic-checks.md)).

| Check | Fails on |
|---|---|
| Refs | Dangling (target missing), duplicate (breaks cardinality), unused (anchor never referenced) |
| Links | Broken link, missing back-link |
| Build | Second build differs from the first (idempotent) |
| Model rules | Any rule function returns a violation |

Gate: 0 across all four. Test the model validator with `node:test`.

## Reference

| Piece | Where |
|---|---|
| Reference implementation | [contract-pipeline](../development/contract-pipeline/): relations `lib/relations.mjs`, click-through browsers `lib/web/ref-ui.mjs`, gate `0 broken links, 0 missing back-links` |
| Diagram view kit | [flow-diagram](../understand/flow-diagram/SKILL.md): `ref` / `href` on nodes and edges make them clickable |

## Next

Kit not extracted: one load site here (the second use is outside this repo and cannot import from it), and the code is tied to contract-pipeline (default relations, theme CSS variables, `html.mjs`), which imports nothing from `shared/`.

Extract to `shared/knowledge/` when a second in-repo consumer or an install path for shared `.mjs` exists:

1. `relations.mjs` core (registry, `checkRelation`, `summarizeRelation`); `requirementNodes` and the two default relations stay
2. `ref-ui.mjs` with a documented theme-variable contract (`--bg`, `--card`, `--line`, `--fg`, `--muted`, `--ok`, `--hard`)
3. A generic back-link and idempotent-build checker, from `web/check.mjs`

Enforced by: review; the consuming kit's scripts.
