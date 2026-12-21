import assert from "node:assert/strict";
import test from "node:test";
import { provenanceViolations } from "../provenance.mjs";

test("a fact without provenance passes", () => {
  assert.deepEqual(provenanceViolations([{ id: "F1" }]), []);
});

test("a fast fact needs a verifiedBy from a higher tier", () => {
  const out = provenanceViolations([
    { id: "F2", by: "fast" },
    { id: "F3", by: "fast", verifiedBy: "standard" },
    { id: "F4", by: "fast", verifiedBy: "smart" },
  ]);
  assert.equal(out.length, 1);
  assert.match(out[0], /^fact F2:/);
});

test("verifiedBy at or below by fails", () => {
  const out = provenanceViolations([
    { id: "F5", by: "fast", verifiedBy: "fast" },
    { id: "F6", by: "smart", verifiedBy: "standard" },
    { id: "F7", by: "standard", verifiedBy: "smart" },
  ]);
  assert.deepEqual(out.map((m) => m.slice(0, 7)), ["fact F5", "fact F6"]);
});

test("a standard or smart fact needs no verifiedBy", () => {
  assert.deepEqual(provenanceViolations([{ id: "F8", by: "standard" }, { id: "F9", by: "smart" }]), []);
});

test("an unknown tier fails", () => {
  const out = provenanceViolations([{ id: "F10", by: "cheap" }, { id: "F11", by: "fast", verifiedBy: "best" }]);
  assert.equal(out.length, 2);
});
