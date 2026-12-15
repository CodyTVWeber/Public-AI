import assert from "node:assert/strict";
import test from "node:test";
import { createKinds } from "../kinds.mjs";
import { linkProblems, mappingErrors, mappingNodes, mappingState } from "../mapping.mjs";

const flows = [{ id: "checkout" }, { id: "refund" }, { id: "audit" }];
const entries = [
  { flow: "checkout", links: [{ system: "billing", status: "covered", commentary: "charges the card" }, { system: "ledger", status: "partial", commentary: "writes entry" }] },
  { flow: "refund", links: [{ system: "billing", status: "covered", commentary: "" }] },
  { flow: "audit", links: [], waiver: { status: "deferred", rationale: "next quarter" } },
];

test("state is linked with commentary, waived with rationale, else unlinked", () => {
  assert.equal(mappingState(entries[0]), "linked");
  assert.equal(mappingState(entries[1]), "unlinked");
  assert.equal(mappingState(entries[2]), "waived-deferred");
  assert.equal(mappingState(undefined), "unlinked");
});

test("link problems flag empty commentary and unknown targets", () => {
  const keyOf = (l) => l.system;
  assert.deepEqual(linkProblems(entries[1].links, { keyOf, known: new Set(["ledger"]) }), [
    { problem: "empty_commentary", key: "billing" },
    { problem: "dangling_target", key: "billing" },
  ]);
  assert.deepEqual(linkProblems(entries[0].links, { keyOf }), []);
});

test("structural errors cover duplicates, bad statuses, missing key fields, and entry rules", () => {
  const bad = [
    { flow: "a", links: [{ system: "", status: "nope", commentary: "x" }], waiver: { status: "maybe", rationale: "r" } },
    { flow: "a", links: [] },
  ];
  const errors = mappingErrors(bad, { idOf: (e) => e.flow, linkStatuses: ["covered", "partial"], waiverStatuses: ["deferred"], keyFields: ["system"], entryErrors: (e, id) => (e.owner ? [] : [id + ": no owner"]) });
  assert.deepEqual(errors, [
    "a: waiver.status must be one of [deferred]",
    "a: link[0] needs system",
    "a: link[0] status must be one of [covered, partial]",
    "a: no owner",
    "a: duplicate entry",
    "a: no owner",
  ]);
});

test("a planning-docs mapping registers as an M:N kind and flags the uncovered flow", () => {
  const kinds = createKinds();
  kinds.define("flow-systems", { title: "Flow System Coverage", cardinality: "M:N" });
  const nodes = mappingNodes(flows, entries, { anchor: "flows.md", entryIdOf: (e) => e.flow, memberOf: (l) => l.system });
  const status = Object.fromEntries(kinds.check("flow-systems", nodes).map((r) => [r.id, r.status]));
  assert.deepEqual(status, { checkout: "OK", refund: "OK", audit: "OK" });
  const unlinked = mappingNodes(flows, [], { anchor: "flows.md", entryIdOf: (e) => e.flow, memberOf: (l) => l.system });
  assert.equal(kinds.summarize("flow-systems", unlinked).dangling, 3);
});
