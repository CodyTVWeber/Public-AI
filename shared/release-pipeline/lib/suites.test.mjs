import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runSuites } from "./suites.mjs";

test("empty required suite fails", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-suite-"));
  mkdirSync(join(root, "tests/system"), { recursive: true });
  const report = runSuites(root, { system: { dir: "tests/system", required: true } });
  assert.equal(report.ok, false);
  assert.equal(report.results.system.status, "fail");
});

test("empty optional suite skips", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-suite-opt-"));
  mkdirSync(join(root, "tests/api"), { recursive: true });
  const report = runSuites(root, { api: { dir: "tests/api", required: false } });
  assert.equal(report.ok, true);
  assert.equal(report.results.api.status, "SKIP");
});

test("passing command suite passes", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-suite-cmd-"));
  const report = runSuites(root, { structure: { run: "true", required: true } });
  assert.equal(report.ok, true);
  assert.equal(report.results.structure.status, "pass");
});
