import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXAMPLES, dissected, readJson, run, tempDir, writeJson } from "./support.mjs";

const SOFT_ID = "RFP-S02.2-002";
const ADDRESSES = join(EXAMPLES, "addresses.json");

function scoredXref(score, { link = true } = {}) {
  const xref = readJson(join(EXAMPLES, "xref.json"));
  const { doc } = dissected();
  const soft = doc.requirements.find((r) => r.id === SOFT_ID);
  xref.entries.push({
    rfp_id: SOFT_ID,
    rfp_hash: soft.hash,
    acceptance: { criterion: "soft", evidence: null },
    waiver: null,
    links: link ? [{ doc: "A", address: "§2", commentary: "Optional future phases are priced separately.", status: "partial" }] : [],
    score,
  });
  return xref;
}

function verify(xref, extra = []) {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  const path = join(dir, "xref.json");
  writeJson(path, xref);
  const result = run("verify", requirementsPath, path, "--addresses", ADDRESSES, "--out", dir, ...extra);
  return { ...result, report: readJson(join(dir, "coverage-report.json")), dir };
}

test("may statements are soft tier and binding requirements are hard tier", () => {
  const { doc } = dissected();
  const soft = doc.requirements.filter((r) => r.tier === "soft");
  assert.deepEqual(soft.map((r) => [r.id, r.modality]), [[SOFT_ID, "may"]]);
  assert.ok(doc.requirements.filter((r) => r.tier === "hard").every((r) => r.modality !== "may"));
  assert.equal(doc.counts.hard + doc.counts.soft, doc.counts.total);
  assert.ok(doc.skipped_prose.every((s) => !/\bmay\b/i.test(s.text)));
});

test("soft scores 0..10 aggregate as sum(scores) / (10 * soft_count)", () => {
  for (const [score, display] of [[7, "7/10 (70%)"], [10, "10/10 (100%)"], [0, "0/10 (0%)"]]) {
    const { code, report } = verify(scoredXref(score));
    assert.equal(code, 0);
    assert.equal(report.soft.display, display);
    assert.deepEqual([report.soft.numerator, report.soft.denominator, report.soft.soft_count], [score, 10, 1]);
  }
  assert.equal(verify(scoredXref(7)).report.soft.ratio, 0.7);
});

test("all-zero soft scores warn but still exit 0 when hard requirements pass", () => {
  const { code, report, dir } = verify(scoredXref(0, { link: false }));
  assert.equal(code, 0);
  assert.equal(report.pass, true);
  assert.equal(report.warnings.length, 1);
  assert.match(report.warnings[0], /score 0/);
  assert.match(readFileSync(join(dir, "coverage-report.md"), "utf8"), /WARNING: all 1 soft/);
  const unscored = verify(readJson(join(EXAMPLES, "xref.json")));
  assert.equal(unscored.code, 0);
  assert.equal(unscored.report.warnings.length, 1);
  assert.equal(unscored.report.soft.items[0].score, 0);
});

test("scored soft item does not warn and unscored linked soft item defaults to 0", () => {
  assert.deepEqual(verify(scoredXref(3)).report.warnings, []);
  const linkedUnscored = verify(scoredXref(null));
  assert.equal(linkedUnscored.report.soft.items[0].score, 0);
});

test("out-of-range or non-integer soft score is a structural failure", () => {
  for (const bad of [11, -1, 2.5, "7"]) {
    const { code, report } = verify(scoredXref(bad));
    assert.equal(code, 1, String(bad));
    assert.equal(report.summary.failures.structural, 1, String(bad));
  }
});

test("soft issues other than structural ones never fail verify", () => {
  const xref = scoredXref(5);
  const entry = xref.entries.at(-1);
  entry.links[0].address = "§99";
  entry.rfp_hash = "deadbeef";
  const { code, report } = verify(xref);
  assert.equal(code, 0);
  assert.ok(report.soft_notes.length >= 2);
  assert.equal(report.soft.items[0].score, 5);
});

test("scaffold keeps a recorded soft score and renders tier and score", () => {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  writeJson(join(dir, "xref.json"), scoredXref(6));
  assert.equal(run("implement", "scaffold", requirementsPath, "--out", dir).code, 0);
  const xref = readJson(join(dir, "xref.json"));
  assert.equal(xref.entries.find((e) => e.rfp_id === SOFT_ID).score, 6);
  assert.equal(xref.entries.find((e) => e.rfp_id === "RFP-S01-001").score, undefined);
  assert.equal(run("implement", "render", requirementsPath, join(dir, "xref.json"), "--out", dir).code, 0);
  const md = readFileSync(join(dir, "xref.md"), "utf8");
  const html = readFileSync(join(dir, "xref.html"), "utf8");
  assert.match(md, /tier: soft · score: 6\/10/);
  assert.match(md, /tier: hard/);
  assert.match(html, /tier: soft · score: 6\/10/);
});
