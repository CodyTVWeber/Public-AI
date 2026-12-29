import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBatch, renderBatch, weekId } from "../ai-health_batch.mjs";
import { gateBatch } from "../ai-health_gate.mjs";
import { postingEnabled, postBatch } from "../ai-health_post.mjs";
import { gitRoot } from "../ai-health_fs.mjs";
import { appendEvent } from "../ai-health_store.mjs";
import { writePack } from "./ai-health_fixture.mjs";

test("C-16 weekId is stable for one instant", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  assert.equal(weekId(now), weekId(now));
  assert.match(weekId(now), /^\d{4}-\d{2}$/);
});

test("C-16 posting stays off without the flag and env", () => {
  const prior = process.env.AI_HEALTH_POST;
  delete process.env.AI_HEALTH_POST;
  try {
    assert.equal(postingEnabled({ post: true }), false);
    assert.equal(postingEnabled({ post: false }), false);
    const result = postBatch({ post: true, gate: { ok: true }, week: "2026-51", body: "x", root: gitRoot(), home: "" });
    assert.equal(result.posted, false);
    assert.equal(result.reason, "posting-off");
  } finally {
    if (prior === undefined) delete process.env.AI_HEALTH_POST;
    else process.env.AI_HEALTH_POST = prior;
  }
});

test("C-17 gateBatch rejects free text and unknown slugs", () => {
  const root = gitRoot();
  assert.equal(gateBatch({ root, body: "hello from a laptop\n" }).ok, false);
  assert.equal(gateBatch({ root, body: "unknown-slug n=1 est=1\n" }).ok, false);
});

test("C-17 gateBatch accepts a rendered pack batch", () => {
  const home = mkdtempSync(join(tmpdir(), "ai-health-batch-"));
  const pack = mkdtempSync(join(tmpdir(), "ai-health-pack-"));
  try {
    writePack(pack);
    appendEvent(home, {
      slug: "AGENTS.md",
      grade: 2,
      tag: "ok",
      session: "abc",
      weight: 1,
      at: Date.now(),
    });
    const batch = buildBatch({ root: pack, home, week: "2026-51" });
    const body = renderBatch(batch);
    const gate = gateBatch({ root: gitRoot(), body });
    assert.equal(gate.ok, true, gate.reason);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(pack, { recursive: true, force: true });
  }
});
