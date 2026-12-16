import assert from "node:assert/strict";
import test from "node:test";
import { budgetViolations, isRef, overWords, wordCount } from "../budget.mjs";

test("wordCount splits on whitespace", () => {
  assert.equal(wordCount("a  b\nc"), 3);
  assert.equal(wordCount(""), 0);
});

test("a doc over its cap, a doc with no cap, and a total over its cap each fail", () => {
  const sizes = { "a.md": 120, "b.md": 10, "c.md": 5 };
  const messages = budgetViolations({ sizes, caps: { "a.md": 100, "b.md": 50 }, total: 130 });
  assert.deepEqual(messages, ["a.md: 120 words over its cap of 100; cut 20", "c.md: no word cap", "total: 135 words over the cap of 130; cut 5"]);
  assert.deepEqual(budgetViolations({ sizes: { "a.md": 1 }, caps: { "a.md": 2 }, total: 2 }), []);
});

test("a ref has no spaces; prose is not a ref", () => {
  for (const ok of ["repo@abc1234:src/A.kt:10-12", "test-s3-listing", "sqledge:run-03"]) assert.ok(isRef(ok), ok);
  for (const bad of ["Local run on H2", "see the README", ""]) assert.ok(!isRef(bad), bad);
});

test("overWords counts words against a limit", () => {
  assert.ok(overWords("a b c", 2));
  assert.ok(!overWords("a b", 2));
});
