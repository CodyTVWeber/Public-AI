import assert from "node:assert/strict";
import test from "node:test";
import { evidencePassing, formatEvidence } from "./evidence.mjs";

test("passing record needs deploy and contained", () => {
  const record = {
    commit: "abc",
    staging_head: "abc",
    contained: "true",
    deploy: "pass",
    suites: { system: { status: "pass" }, api: { status: "SKIP" } },
  };
  assert.equal(evidencePassing(record), true);
  assert.match(formatEvidence(record), /contained=true/);
});

test("failed deploy does not pass", () => {
  assert.equal(evidencePassing({ deploy: "fail", contained: "true", suites: {} }), false);
});
