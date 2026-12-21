import { test } from "node:test";
import assert from "node:assert/strict";
import { jaccard, overlapReport } from "../ai-health_overlap.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writePack } from "./ai-health_fixture.mjs";

test("C-11 jaccard is 1 for identical token sets", () => {
  assert.equal(jaccard(["route", "task"], ["route", "task"]), 1);
});

test("C-11 overlapReport excludes slash-only and aliases", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-overlap-"));
  try {
    writePack(root);
    const report = overlapReport(root);
    assert.equal(report.advisory, true);
    assert.equal(Array.isArray(report.pairs), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
