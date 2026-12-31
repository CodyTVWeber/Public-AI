import { test } from "node:test";
import assert from "node:assert/strict";
import { grade } from "./sample.mjs";
test("A", () => {
  assert.equal(grade(95), "A");
});
