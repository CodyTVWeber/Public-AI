---
name: flow-diagram
description: >
  Split a sequence diagram or system walk-through into small left-to-right flow diagrams (SVG and HTML) from a JSON spec.
  Use when a diagram is too big to read, or when asked for flow diagrams, an architecture flow, or a process picture with manual steps and gaps.
argument-hint: "[topic or existing diagram]"
min-tier: fast
---

# Flow diagram

One flow per phase, never one giant diagram. Output is self-contained SVG plus one HTML, plain white, sans-serif, no CDN.

## 1. Split

- One diagram per phase or flow; aim for 5-7 flows per topic, not one per step
- Layout branches: several roots and fan-outs stack as rows in a column. Cap per flow: ≤ 7 columns (left-to-right steps), ≤ 3 nodes per column, ≤ 12 nodes total; script rejects more (`--max-nodes N` raises the column cap, total follows as N + 5; only with a stated reason)
- Merge phases that share actors into one branching flow before splitting; split when the cap trips or a flow has no short name
- A shared node (a database, an app) may repeat across flows; each flow stands alone
- Sequence diagram input: each activation group or lifeline phase becomes one flow; keep one actor per flow when possible
- Prose goes in `description`, `notes`, and `edge.note`, never in labels

## 2. Spec

JSON, schema in `scripts/flow-diagram.mjs --help`; worked example `examples/order-flows.json` (fictional). All text fields below marked optional keep older specs valid.

| Field | Rule |
|---|---|
| `flow.description` | optional; one or two sentences above the diagram in `index.html` |
| `flow.notes` | optional string array; footnotes under the diagram in `index.html` |
| `node.kind` | `actor` stick figure · `service` white circle · `db` cylinder · `saas` rounded rectangle |
| `node.label` | ≤ 28 chars; name only, no prose |
| `edge.label` | ≤ 48 chars; a verb; wraps to two lines at 22. Step number is added from edge order |
| `edge.note` | optional string; shown beside its step in the numbered list in `index.html`, never in the SVG |
| `edge.manual` | true → orange dashed arrow (a person does it) |
| `edge.gap` | true → red `GAP` tag (nobody owns it, or it is missing) |
| `node.ref`, `edge.ref` | optional string; wraps the shape in `<g data-ref="…">` so a host page can route clicks; an edge also gets an invisible wide hit line |
| `node.href`, `edge.href` | optional string; wraps the shape in `<a href>` (SVG stays free of links when absent) |

- Real names from the source (code, doc, ticket); never invent a step or a gap
- Every node needs an edge; edges list in time order
- Repeated edges between one pair draw as offset parallel lines; each keeps its own label

## 3. Generate

`node understand/flow-diagram/scripts/flow-diagram.mjs SPEC.json --out DIR` writes `DIR/<flow id>.svg` per flow and `DIR/index.html` with all of them: contents list, then per flow the description, diagram, numbered step list (with notes, manual, and GAP tags), and footnotes. No wrapper page needed. Exit 1 lists every spec error; fix and rerun. Each SVG carries its own legend.

## 4. Look

- Render each SVG (`rsvg-convert` or a browser) and view it. Fix label overlaps by shortening labels, reordering edges, or splitting the flow, never by editing the SVG
- Save next to the doc it illustrates; never hand-edit generated files

Related: [`explain-code`](../explain-code/SKILL.md) animates a bug path. [`presentation`](../../writing/presentation/SKILL.md) for a deck.
