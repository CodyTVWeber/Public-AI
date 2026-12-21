import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dupesReport } from "../ai-health_dupes.mjs";
import { gitAdd, writePack } from "./ai-health_fixture.mjs";

test("C-10 dupesReport finds shared normalized lines", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-dupes-"));
  try {
    writePack(root);
    const line = "Shared business sentence that is long enough to hash.\n";
    writeFileSync(join(root, "one.md"), line);
    writeFileSync(join(root, "two.md"), line);
    gitAdd(root);
    const report = dupesReport(root);
    assert.equal(report.advisory, true);
    assert.equal(report.lineHashes.some((row) => row.n >= 2), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
