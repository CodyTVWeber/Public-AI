import { test } from "node:test";
import assert from "node:assert/strict";
import { duplicateClusters, normalizeTitle, titleSimilarity } from "../dupes.mjs";

test("normalizeTitle strips type prefix then alnum", () => {
  assert.equal(normalizeTitle("feat(scope): Improve Align Docs!!!"), "improve align docs");
  assert.equal(normalizeTitle("Fix: Login  Timeout"), "login timeout");
  assert.equal(normalizeTitle(""), "");
});

test("titleSimilarity treats type-prefixed near titles as close", () => {
  assert.ok(
    titleSimilarity("feat: improve align skill docs", "feat: improve Align skill documentation") >= 0.6,
  );
  assert.equal(titleSimilarity("", "feat: x"), 0);
});

test("duplicateClusters groups similar titles", () => {
  const rows = [
    { number: 1, title: "feat: improve align skill docs" },
    { number: 2, title: "feat: improve Align skill documentation" },
    { number: 3, title: "unrelated checkout bug" },
  ];
  const clusters = duplicateClusters(rows);
  assert.equal(clusters.length, 1);
  assert.deepEqual(clusters[0].numbers, [1, 2]);
});
