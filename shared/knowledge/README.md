# Knowledge kit

Generic reference system. Zero dependencies, plain Node ESM: copy this folder into any repo. Rule: [knowledge-model](../knowledge-model.md). Domain words live only in the consumer.

| File | Role |
|---|---|
| `kinds.mjs` | `createKinds()`: register reference kinds, each with a cardinality (`1:1`, `1:N`, `M:N`); `check` and `summarize` nodes `{id, anchors[], members[]}` to OK, DANGLING, DUPLICATE |
| `definitions.mjs` | One canonical anchor, many mentions: `createDefinitionIndex()`, `collectDocs`, `definitionRows`, `formatRow`, `noteOf` |
| `id-patterns.mjs` | `createIdPatterns(idSource)`: mention and definition-line regexes plus `idsIn` (range expansion) from one id shape |
| `mapping.mjs` | M:N mapping with per-link status and commentary: `mappingState`, `linkProblems`, `mappingErrors`, `mappingNodes` |
| `ref-ui.mjs`, `browse-script.mjs`, `html.mjs` | Click-through views: cards, filter pills, search, detail head, back-link locations |
| `theme.mjs`, `overview.mjs` | Shared look: colour tokens with dark mode, nav, badges, cards, filters, tables, print (`THEME_CSS`); stat tiles, entry cards, and a coverage matrix whose cells are chips linking to entities (`matrixTable`) |
| `resolution.mjs` | Todo from gaps: ranked methods (`kind` ai or human, `writes`), checkpoints with a safety level, `resolveBy` steps as the only source of next steps. `resolutionViolations(model)` returns strings for: no resolveBy, unresolved refs, human before AI, write outside a writing method at a local-write checkpoint, `nextSteps` present. `todoItems`, `nextUp`, `groupByMethod`, `DEFAULT_METHODS` (local run, observe, query, read code, read docs, ask human) |
| `todo-queue.mjs` | Queue view of the items: `todoQueueHtml` (next up, method groups with counts, one row per todo, linked chips tinted go, warn, or issue by checkpoint safety, filter pills), `todoQueueBlocks` (markdown), `TODO_CSS`, `TODO_FILTER_JS`. Links come from caller resolvers |
| `plays.mjs` | Derived groupings: `plays(model, {groupBy, gapLabel})` groups todo steps by a ref (person, scenario, checkpoint, system) with `byMethod(table)`, counts distinct gaps, ranks by method rank then count; `topPlays`, `playsHtml` (expandable cards), `playsBlocks` (markdown), `PLAYS_CSS`. `resolutionViolations` also checks `model.people` and `model.scenarios` refs and free-text names |
| `budget.mjs` | Word budgets: `wordCount`, `budgetViolations({sizes, caps, total})` fails a doc over its cap, a doc without a cap, or a total over its cap; `isRef`, `overWords` for shape limits (a gap is short and its evidence is refs). The consumer's build calls it, so a fold that adds facts cannot grow the docs |
| `provenance.mjs` | Optional per-fact `by` and `verifiedBy` tiers (`fast`, `standard`, `smart`): `provenanceViolations(facts)` fails a `by: fast` fact with no `verifiedBy`, or a `verifiedBy` not above `by`. Rule: [pick-model](../pick-model.md) |
| `nav-menu.mjs`, `entity-search.mjs`, `evidence-ref.mjs`, `markdown-sections.mjs` | Viewer parts, each a self-contained function so a consumer can inline `String(fn)` into its client script: `menuHtml(views)` and `MENU_CSS` (one hamburger over the views); `searchEntities(entities, query, textOf)` (every term must hit; title over key over body); `evidenceHtml(escapedText)` (`repo@sha:path:lines` shows `repo@sha:path` with the line range secondary); `sectionsOf(markdown)` (heading level, anchor, own text) |
| `site-check.mjs` | Broken link and missing back-link check over generated HTML (`checkSite(root, {layerOf})`) |
| `check.mjs` | CLI: `check.mjs nodes model.json`, `check.mjs provenance model.json`, `check.mjs links site-dir --layers a,b` (`--help`) |

## Register kinds

```js
import { createKinds } from "./kinds.mjs";
const kinds = createKinds();
kinds.define("systems", { title: "System References", cardinality: "1:N" });
kinds.define("flow-edges", { title: "Flow Edge References", cardinality: "M:N" });
kinds.check("systems", [{ id: "billing", anchors: ["systems.md"], members: ["checkout", "refund"] }]);
```

- Anchor = where the id is defined; member = a mention. `1:N` and `1:1` allow one anchor; `1:1` allows one member
- `needsUse: false` on a node exempts an unused anchor (a waiver)
- Feed nodes from `createDefinitionIndex().nodes(...)` (text extraction or declared ids) or `mappingNodes(...)` (link entries)
- Two shapes ship: definition (one anchor, many mentions) and mapping (many to many, per-link status and commentary); any kind can use either

## Tests

`node --test shared/knowledge/tests/*.test.mjs`. Examples there use planning docs (systems, flows, edges, tickets).
