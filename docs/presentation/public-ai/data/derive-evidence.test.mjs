import assert from "node:assert/strict";
import { test } from "node:test";
import { countChangePaths } from "./derive-evidence.mjs";

test("re-exports Change-Path counts", () => {
  assert.deepEqual(countChangePaths(["feat: a\n\nChange-Path: fast\n"]), { fast: 1, full: 0 });
});
