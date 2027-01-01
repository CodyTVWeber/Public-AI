import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { DEFAULT_STACK_PATHS } from "../stack-paths.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function read(rel) {
  return readFileSync(join(ROOT, rel), "utf8");
}

test("fast-track rule names the chain and safety floor", () => {
  const text = read("shared/fast-track.md");
  assert.match(text, /implement/);
  assert.match(text, /scripts plus CI/);
  assert.match(text, /post-merge monitor/i);
  assert.match(text, /intake signal/);
  assert.match(text, /does not auto-revert/);
  assert.match(text, /Change-Path/);
  assert.match(text, /Align/);
  assert.match(text, /watch/);
});

test("change-pipeline and indexes point at fast-track", () => {
  assert.match(read("shared/change-pipeline.md"), /fast-track/);
  assert.match(read("shared/pack-rules-index.md"), /fast-track/);
  assert.match(read("shared/README.md"), /fast-track\.md/);
  assert.match(read("shared/fast-track.md"), /tier-depth/);
});

test("stack-paths defaults include fast-track keys", () => {
  assert.ok(DEFAULT_STACK_PATHS.fastTrackAllowGlobs.length > 0);
  assert.ok(DEFAULT_STACK_PATHS.fastTrackDenyGlobs.length > 0);
  assert.equal(typeof DEFAULT_STACK_PATHS.fastTrackMaxLines, "number");
  assert.match(read("shared/stack-paths.md"), /fastTrackAllowGlobs/);
});
