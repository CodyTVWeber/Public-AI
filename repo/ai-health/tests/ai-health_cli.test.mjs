import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writePack } from "./ai-health_fixture.mjs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "ai-health.mjs");

test("C-1 --report prints JSON and exits 0 on a fixture", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-cli-"));
  try {
    writePack(root);
    const ran = spawnSync("node", [CLI, "--report", "--root", root], { encoding: "utf8" });
    assert.equal(ran.status, 0, ran.stderr);
    const report = JSON.parse(ran.stdout);
    assert.equal(report.mode, "report");
    assert.equal(report.load.advisory, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-5 --ci does not fail on empty load proof", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-ci-"));
  try {
    writePack(root);
    const ran = spawnSync("node", [CLI, "--ci", "--root", root], { encoding: "utf8" });
    const report = JSON.parse(ran.stdout);
    assert.equal(report.load.advisory, true);
    assert.equal(ran.status, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-6 --canary exits 0 when every CLI skips", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-canary-cli-"));
  try {
    writePack(root);
    const ran = spawnSync("node", [CLI, "--canary", "--root", root], { encoding: "utf8" });
    const report = JSON.parse(ran.stdout);
    assert.equal(Array.isArray(report.canary.results), true);
    assert.equal(ran.status, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
