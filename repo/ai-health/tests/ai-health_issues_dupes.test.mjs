import { test } from "node:test";
import assert from "node:assert/strict";
import { duplicateClusters, normalizeTitle, titleSimilarity } from "../ai-health_issues_dupes.mjs";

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
  assert.equal(titleSimilarity("alpha", "omega"), 0);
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
  assert.equal(clusters[0].titles.length, 2);
  assert.ok(clusters[0].score >= 0.6);
});

test("duplicateClusters returns empty when no pair hits", () => {
  assert.deepEqual(
    duplicateClusters([
      { number: 1, title: "alpha" },
      { number: 2, title: "omega" },
    ]),
    [],
  );
});
