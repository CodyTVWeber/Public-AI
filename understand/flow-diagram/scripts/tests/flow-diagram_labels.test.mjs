import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { labelledLayout, placeLabels } from "../flow-diagram_labels.mjs";
import { layoutFlow } from "../flow-diagram_layout.mjs";
import { distanceToEdge, labelViolations } from "./label-checks.mjs";

const specOf = (relative) => JSON.parse(readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8"));
const flowOf = (spec, id) => spec.flows.find((flow) => flow.id === id);
const fixture = specOf("./fixtures/diagonal-flows.json");
const example = specOf("../../examples/order-flows.json");

for (const spec of [fixture, example]) {
  for (const flow of spec.flows) {
    test(`${flow.id}: labels hug their edge and collide with nothing`, () => {
      assert.deepEqual(labelViolations(flow), []);
    });
  }
}

test("lower diagonal edge keeps its label and badge on its own side", () => {
  const laid = labelledLayout(flowOf(fixture, "stock-upload"));
  const [fill] = laid.edges.filter((edge) => edge.step === 3);
  const block = laid.blocks.get(fill);
  assert.ok(distanceToEdge(block, fill) < 30);
  const upload = laid.edges.find((edge) => edge.step === 2);
  assert.ok(block.y > Math.max(upload.y1, upload.y2), "step 3 label sits below the step 2 edge");
});

test("badge sits next to its label, never beyond it", () => {
  const laid = labelledLayout(flowOf(fixture, "stock-upload"));
  for (const edge of laid.edges.filter((e) => e.gap)) {
    const block = laid.blocks.get(edge);
    assert.ok(block.tagY >= block.y - block.halfHeight - 0.01);
    assert.ok(block.tagY + 16 <= block.y + block.halfHeight + 0.01);
  }
});

test("a tight fan-out grows the layout until nothing collides", () => {
  const flow = flowOf(fixture, "tight-fan-out");
  const compact = layoutFlow(flow);
  assert.ok(placeLabels(compact).clashes > 0, "fixture must be tight at the default spacing");
  const grown = labelledLayout(flow);
  assert.equal(grown.clashes, 0);
  assert.ok(grown.height > compact.height || grown.width > compact.width);
});
