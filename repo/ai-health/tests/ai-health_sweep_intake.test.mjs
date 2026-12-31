import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { queuePath, readQueue } from "../../../development/intake/signal.mjs";
import { appendFailingSignals } from "../ai-health_sweep_intake.mjs";

test("appendFailingSignals writes red and warn checks onto the queue", () => {
  const root = mkdtempSync(join(tmpdir(), "health-"));
  try {
    const got = appendFailingSignals({
      root,
      checks: [
        { name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["a.mjs"] },
        { name: "links", exit: 0, fail_count: 0, warn_count: 0, top_offenders: [] },
      ],
    });
    assert.equal(got.count, 1);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.equal(queue[0].source, "ci");
    assert.equal(queue[0].title, "suite");
    assert.equal(queue[0].tier, "parse");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("green checks append nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "health-"));
  try {
    const got = appendFailingSignals({
      root,
      checks: [{ name: "suite", exit: 0, fail_count: 0, warn_count: 0, top_offenders: [] }],
    });
    assert.equal(got.count, 0);
    assert.equal(readQueue(queuePath(root)).length, 0);
  } finally {
    rmSync(root, { recursive: true });
  }
});
