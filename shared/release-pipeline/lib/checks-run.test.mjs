import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runChecks } from "./checks-run.mjs";

test("ordered checks pass", () => {
  const root = seed([
    { name: "one", run: "true", required: true },
    { name: "two", run: "true", required: true },
  ]);
  const report = runChecks(root);
  assert.equal(report.ok, true);
  assert.deepEqual(report.results.map((row) => row.name), ["one", "two"]);
});

test("failing check stops the list", () => {
  const root = seed([
    { name: "one", run: "false", required: true },
    { name: "two", run: "true", required: true },
  ]);
  const report = runChecks(root);
  assert.equal(report.ok, false);
  assert.equal(report.results.length, 1);
});

function seed(checks) {
  const root = mkdtempSync(join(tmpdir(), "rp-checks-"));
  writeFileSync(join(root, "release-pipeline.json"), JSON.stringify({ checks }));
  return root;
}
