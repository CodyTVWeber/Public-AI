import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../ai-health_args.mjs";

test("C-1 parseArgs defaults to report", () => {
  const args = parseArgs([]);
  assert.equal(args.report, true);
  assert.equal(args.ci, false);
});

test("C-1 parseArgs accepts --ci --report --canary", () => {
  assert.equal(parseArgs(["--ci"]).ci, true);
  assert.equal(parseArgs(["--report"]).report, true);
  assert.equal(parseArgs(["--canary"]).canary, true);
});

test("C-1 parseArgs rejects unknown flags", () => {
  assert.equal(parseArgs(["--nope"]).error, true);
});
