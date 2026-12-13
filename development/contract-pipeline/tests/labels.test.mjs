import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TIER_LABEL, badge } from "../lib/web/layout.mjs";
import { SYNTHETIC_RFP, EXAMPLES, dissected, run, tempDir } from "./support.mjs";

test("hard and soft requirements are named in full in badges", () => {
  assert.deepEqual(TIER_LABEL, { hard: "Hard requirement", soft: "Soft requirement" });
  assert.match(badge({ tier: "hard" }), />Hard requirement</);
  assert.match(badge({ tier: "soft", score: { scored: true, score: 4 } }), />Soft requirement 4\/10</);
});

test("index, matrix and xref pages say Hard requirements and Soft requirements", () => {
  const { requirementsPath } = dissected();
  const out = join(tempDir(), "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + join(EXAMPLES, "docs", "b.md");
  assert.equal(run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out).code, 0);
  const matrix = readFileSync(join(out, "matrix.html"), "utf8");
  for (const label of ["Total requirements", "Hard requirements", "Soft requirements", "Soft requirement score", "Hard and soft requirement matrix"]) assert.ok(matrix.includes(label), label);
  assert.ok(!/>HARD<|soft MAY|hard \(blocking\)/.test(matrix));
  assert.match(readFileSync(join(out, "rfp.html"), "utf8"), /title="(Hard|Soft) requirement RFP-/);
});

test("matrix filter script only reads rows of the matrix table", () => {
  const { requirementsPath } = dissected();
  const out = join(tempDir(), "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + join(EXAMPLES, "docs", "b.md");
  assert.equal(run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out).code, 0);
  const matrix = readFileSync(join(out, "matrix.html"), "utf8");
  assert.match(matrix, /querySelectorAll\("table\.matrix tbody tr"\)/);
  assert.doesNotMatch(matrix, /querySelectorAll\("tbody tr"\)/);
});
