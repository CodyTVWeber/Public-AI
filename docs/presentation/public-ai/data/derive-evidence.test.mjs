import assert from "node:assert/strict";
import { test } from "node:test";
import { countChangePaths } from "./derive-evidence.mjs";

test("counts Change-Path trailers", () => {
  assert.deepEqual(countChangePaths([]), { fast: 0, full: 0 });
  assert.deepEqual(
    countChangePaths([
      "feat: a\n\nChange-Path: fast\n",
      "feat: b\n\nChange-Path: full\n",
      "feat: c\n\nChange-Path: FAST\n",
      "feat: d\n",
    ]),
    { fast: 2, full: 1 },
  );
});
