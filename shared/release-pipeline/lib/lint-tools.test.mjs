import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { lintCleanCode, lintDocs } from "./lint-tools.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("clean-code calls the synced tool", () => {
  const ran = lintCleanCode(root, "HEAD");
  assert.equal(ran.status, 0, ran.stderr);
});

test("docs lint calls the synced tool", () => {
  const ran = lintDocs(root, "HEAD");
  assert.equal(ran.status, 0, ran.stderr);
});
