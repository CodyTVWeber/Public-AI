import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleDecision } from "../ai-health_sample.mjs";

test("C-15 sampleDecision logs cold calls at weight 1", () => {
  assert.deepEqual(sampleDecision({ grade: 2, count: 0 }), { keep: true, weight: 1 });
  assert.deepEqual(sampleDecision({ grade: 1, count: 9 }), { keep: true, weight: 1 });
});

test("C-15 sampleDecision logs every 5th warm call at weight 5", () => {
  assert.equal(sampleDecision({ grade: 2, count: 10 }).keep, true);
  assert.equal(sampleDecision({ grade: 2, count: 10 }).weight, 5);
  assert.equal(sampleDecision({ grade: 2, count: 11 }).keep, false);
});

test("C-15 sampleDecision logs every 10th hot call at weight 10", () => {
  assert.equal(sampleDecision({ grade: 2, count: 50 }).keep, true);
  assert.equal(sampleDecision({ grade: 2, count: 50 }).weight, 10);
  assert.equal(sampleDecision({ grade: 2, count: 51 }).keep, false);
});

test("C-15 sampleDecision always logs grade 0 at weight 1", () => {
  assert.deepEqual(sampleDecision({ grade: 0, count: 80 }), { keep: true, weight: 1 });
});
