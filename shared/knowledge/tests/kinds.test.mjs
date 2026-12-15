import assert from "node:assert/strict";
import test from "node:test";
import { createKinds } from "../kinds.mjs";

const statuses = (kinds, name, nodes) => Object.fromEntries(kinds.check(name, nodes).map((r) => [r.id, r.status]));

function planningKinds() {
  const kinds = createKinds();
  kinds.define("systems", { title: "System References", cardinality: "1:N" });
  kinds.define("edges", { title: "Flow Edge References", cardinality: "M:N" });
  kinds.define("tickets", { title: "Ticket References", cardinality: "1:1" });
  return kinds;
}

test("a registry starts empty and each registry is independent", () => {
  const a = createKinds();
  const b = createKinds();
  a.define("systems", { title: "Systems", cardinality: "1:N" });
  assert.deepEqual(a.names(), ["systems"]);
  assert.deepEqual(b.names(), []);
});

test("define rejects an unknown cardinality and a repeated kind", () => {
  const kinds = planningKinds();
  assert.throws(() => kinds.define("bad", { title: "x", cardinality: "N:1" }), /unknown cardinality/);
  assert.throws(() => kinds.define("systems", { title: "x", cardinality: "1:N" }), /already defined/);
  assert.throws(() => kinds.get("nope"), /unknown kind/);
});

test("cardinality decides which counts break: 1:N allows many mentions, one anchor", () => {
  const kinds = planningKinds();
  const nodes = [
    { id: "billing", anchors: ["systems.md"], members: ["checkout-flow", "refund-flow"] },
    { id: "ledger", anchors: ["systems.md", "legacy.md"], members: ["refund-flow"] },
    { id: "search", anchors: [], members: ["checkout-flow"] },
    { id: "audit", anchors: ["systems.md"], members: [] },
    { id: "gateway", anchors: ["systems.md"], members: [], needsUse: false },
  ];
  assert.deepEqual(statuses(kinds, "systems", nodes), { billing: "OK", ledger: "DUPLICATE", search: "DANGLING", audit: "DANGLING", gateway: "OK" });
});

test("M:N allows many anchors and many mentions", () => {
  const kinds = planningKinds();
  const nodes = [{ id: "checkout-flow", anchors: ["a.md", "b.md"], members: ["edge-1", "edge-2"] }];
  assert.equal(statuses(kinds, "edges", nodes)["checkout-flow"], "OK");
  const s = kinds.summarize("edges", nodes);
  assert.deepEqual([s.cardinality, s.multi_member, s.ok], ["M:N", 1, 1]);
});

test("1:1 fails when a ticket is mentioned by two flows", () => {
  const kinds = planningKinds();
  const nodes = [
    { id: "T-1", anchors: ["flows.md"], members: ["checkout-flow"] },
    { id: "T-2", anchors: ["flows.md"], members: ["checkout-flow", "refund-flow"] },
  ];
  assert.deepEqual(statuses(kinds, "tickets", nodes), { "T-1": "OK", "T-2": "DUPLICATE" });
});

test("summarize counts statuses and shared members", () => {
  const kinds = planningKinds();
  const nodes = [
    { id: "billing", anchors: ["s"], members: ["f1", "f2"] },
    { id: "ledger", anchors: ["s"], members: ["f2"] },
    { id: "search", anchors: [], members: ["f3"] },
  ];
  const s = kinds.summarize("systems", nodes);
  assert.deepEqual([s.title, s.nodes, s.ok, s.dangling, s.duplicate, s.multi_member, s.multi_anchor], ["System References", 3, 2, 1, 0, 1, 1]);
});
