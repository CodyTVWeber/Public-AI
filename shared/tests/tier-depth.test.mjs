import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function read(rel) {
  return readFileSync(join(ROOT, rel), "utf8");
}

test("tier-depth defines fast low medium high from one signal", () => {
  const text = read("shared/tier-depth.md");
  assert.match(text, /classify-tier/);
  assert.match(text, /fast-track/);
  assert.match(text, /\bfast\b/);
  assert.match(text, /\blow\b/);
  assert.match(text, /\bmedium\b/);
  assert.match(text, /\bhigh\b/);
  assert.match(text, /Always on/);
  assert.match(text, /deterministic/);
  assert.match(text, /post-merge monitor/);
  assert.match(text, /intake signal/);
  assert.match(text, /does not auto-revert|no auto-revert/);
  assert.match(text, /one after screenshot/);
  assert.match(text, /video/i);
});

test("indexes and pipeline point at tier-depth", () => {
  assert.match(read("shared/change-pipeline.md"), /tier-depth/);
  assert.match(read("shared/fast-track.md"), /tier-depth/);
  assert.match(read("shared/pack-rules-index.md"), /tier-depth/);
  assert.match(read("shared/README.md"), /tier-depth\.md/);
  assert.match(read("shared/automation-table.md"), /tier-depth\.sh/);
});

test("stage skills link tier-depth without copying the table", () => {
  const files = [
    "development/intake/SKILL.md",
    "development/request/request.md",
    "development/plan/align/align.md",
    "development/plan/write-plan/write-plan.md",
    "development/build/implement/implement.md",
    "development/review/review/review.md",
    "development/build/verify-change/verify-change.md",
    "development/build/verify-ui/verify-ui.md",
    "development/build/verify/verify.md",
    "development/ship/watch/watch.md",
    "development/ship/deploy/deploy.md",
  ];
  for (const rel of files) {
    assert.match(read(rel), /tier-depth/, rel);
  }
  assert.doesNotMatch(read("development/request/request.md"), /\| Stage \| fast \|/);
});
