import { test } from "node:test";
import assert from "node:assert/strict";
import { runCanary, canaryFailed } from "../ai-health_canary.mjs";
import { whichBin } from "../ai-health_spawn.mjs";

test("C-6 runCanary skips cleanly when CLIs are absent", () => {
  const report = runCanary();
  for (const row of report.results) {
    if (!whichBin(row.cli)) assert.equal(row.status, "skip");
  }
  if (report.results.every((row) => row.status === "skip")) assert.equal(canaryFailed(report), false);
});
