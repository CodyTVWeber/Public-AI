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

- One diagram per phase or flow; ≤ 7 nodes each (script rejects more; `--max-nodes N` overrides only with a stated reason)
- A shared node (a database, an app) may repeat across flows; each flow stands alone
- Sequence diagram input: each activation group or lifeline phase becomes one flow; keep one actor per flow when possible
- Fewer than 7 reads better than exactly 7. Cannot name a flow in a few words → split again

## 2. Spec

JSON, schema in `scripts/flow-diagram.mjs --help`; worked example `examples/order-flows.json` (fictional).

| Field | Rule |
|---|---|
| `node.kind` | `actor` stick figure · `service` white circle · `db` cylinder · `saas` rounded rectangle |
| `node.label` | ≤ 28 chars; name only, no prose |
| `edge.label` | ≤ 24 chars; a verb. Step number is added from edge order |
| `edge.manual` | true → orange dashed arrow (a person does it) |
| `edge.gap` | true → red `GAP` tag (nobody owns it, or it is missing) |

- Real names from the source (code, doc, ticket); never invent a step or a gap
- Every node needs an edge; edges list in time order

## 3. Generate

`node understand/flow-diagram/scripts/flow-diagram.mjs SPEC.json --out DIR` writes `DIR/<flow id>.svg` per flow and `DIR/index.html` with all of them. Exit 1 lists every spec error; fix and rerun. Each SVG carries its own legend.

## 4. Look

- Render each SVG (`rsvg-convert` or a browser) and view it. Fix label overlaps by shortening labels or splitting the flow, never by editing the SVG
- Save next to the doc it illustrates; never hand-edit generated files

Related: [`explain-code`](../explain-code/SKILL.md) animates a bug path. [`presentation`](../../writing/presentation/SKILL.md) for a deck.
