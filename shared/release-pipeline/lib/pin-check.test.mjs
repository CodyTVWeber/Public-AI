import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkPin } from "./pin-check.mjs";

test("pin-check fails when the pinned commit is missing", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-pin-"));
  assert.match(checkPin(root).reason, /pinned commit missing/);
});

test("pin-check fails when the synced commit is missing", () => {
  const root = seed("abc1234", "");
  assert.match(checkPin(root).reason, /synced commit missing/);
});

test("pin-check fails on mismatch", () => {
  const root = seed("abc1234", "def5678");
  assert.match(checkPin(root).reason, /mismatch/);
});

test("pin-check passes when the synced commit matches", () => {
  const root = seed("abc1234", "abc1234");
  assert.equal(checkPin(root).ok, true);
});

function seed(pin, synced) {
  const root = mkdtempSync(join(tmpdir(), "rp-pin-"));
  writeFileSync(join(root, "release-pipeline.pin"), `${pin}\n`);
  if (synced) {
    mkdirSync(join(root, ".public-ai"), { recursive: true });
    writeFileSync(join(root, ".public-ai", "SYNC_COMMIT"), `${synced}\n`);
  }
  return root;
}
