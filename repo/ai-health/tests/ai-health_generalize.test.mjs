import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generalizeReport } from "../ai-health_generalize.mjs";
import { gitAdd, writePack } from "./ai-health_fixture.mjs";

test("C-12 generalizeReport never lists deletes", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-gen-"));
  try {
    writePack(root);
    writeFileSync(join(root, "a.md"), "Never skip the gate on this pack.\n");
    writeFileSync(join(root, "b.md"), "Never skip the gate on this pack.\n");
    writeFileSync(join(root, "c.md"), "Never skip the gate on this pack.\n");
    gitAdd(root);
    const report = generalizeReport(root);
    assert.deepEqual(report.deletes, []);
    assert.equal(report.clusters.length >= 1, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
