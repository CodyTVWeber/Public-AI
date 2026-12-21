import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unusedReport } from "../ai-health_unused.mjs";
import { writePack } from "./ai-health_fixture.mjs";
import { buildGraph } from "../ai-health_graph.mjs";

test("C-7 unusedReport is advisory and exempts young files", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-unused-"));
  try {
    writePack(root);
    const report = unusedReport(root);
    assert.equal(report.advisory, true);
    assert.equal(report.unused.length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-7 buildGraph counts SKILL.md symlink as a reference", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-graph-"));
  try {
    writePack(root);
    const graph = buildGraph(root);
    assert.equal((graph.inbound["demo/SKILL.md"] || 0) >= 1, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
