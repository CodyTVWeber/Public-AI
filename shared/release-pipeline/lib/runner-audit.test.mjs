import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { auditRunners } from "./runner-audit.mjs";
import { applyDefaults } from "./defaults.mjs";

test("unserved label fails", () => {
  const job = seed("runs-on: ubuntu-latest\n", []);
  const result = auditRunners(job);
  assert.equal(result.ok, false);
  assert.match(result.reason, /unserved/);
});

test("production-only label with no runner passes with a note", () => {
  const job = seed("runs-on: production-host\n", [
    { name: "test-1", scope: "test", labels: ["ubuntu-latest"], last_seen: "now" },
  ]);
  const result = auditRunners(job);
  assert.equal(result.ok, true);
  assert.match(result.notes.join(" "), /cannot run/);
});

test("production-only label served by a test runner fails", () => {
  const job = seed("runs-on: production-host\n", [
    { name: "test-1", scope: "test", labels: ["production-host"], last_seen: "now" },
  ]);
  const result = auditRunners(job);
  assert.equal(result.ok, false);
  assert.match(result.reason, /test runner/);
});

test("served label passes", () => {
  const job = seed("runs-on: ubuntu-latest\n", [
    { name: "test-1", scope: "test", labels: ["ubuntu-latest"], last_seen: "seen" },
  ]);
  assert.equal(auditRunners(job).ok, true);
});

function seed(workflow, runners) {
  const root = mkdtempSync(join(tmpdir(), "rp-run-"));
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  writeFileSync(join(root, ".github/workflows/checks.yml"), workflow);
  return {
    root,
    runners,
    config: applyDefaults({
      runners: { workflow_dir: ".github/workflows", production_only_labels: ["production-host"] },
    }),
  };
}
