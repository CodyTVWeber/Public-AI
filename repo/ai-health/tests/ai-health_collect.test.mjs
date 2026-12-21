import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectMarker } from "../ai-health_collect.mjs";
import { readEvents } from "../ai-health_store.mjs";

test("C-14 collectMarker stores a salted session hash", () => {
  const home = mkdtempSync(join(tmpdir(), "ai-health-collect-"));
  try {
    const result = collectMarker({
      home,
      marker: { slug: "AGENTS.md", grade: 2, tag: "ok", session: "plain-session" },
    });
    assert.equal(result.kept, true);
    const rows = readEvents(home);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].session === "plain-session", false);
    assert.equal(rows[0].session.length, 64);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("C-14 collectMarker drops an invalid marker", () => {
  const home = mkdtempSync(join(tmpdir(), "ai-health-drop-"));
  try {
    const result = collectMarker({ home, marker: { slug: "AGENTS.md", grade: 4, tag: "ok", session: "s" } });
    assert.equal(result.kept, false);
    assert.equal(readEvents(home).length, 0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
