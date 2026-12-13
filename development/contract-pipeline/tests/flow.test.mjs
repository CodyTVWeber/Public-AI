import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXAMPLES, dissected, readJson, run, tempDir, writeJson } from "./support.mjs";

const XREF = join(EXAMPLES, "xref.json");
const ADDRESSES = join(EXAMPLES, "addresses.json");

test("clarify flags, rejects blanks, accepts filled decisions", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  assert.equal(run("clarify", requirementsPath, "--out", out).code, 0);
  const path = join(out, "decisions.json");
  const doc = readJson(path);
  assert.ok(doc.decisions.some((d) => d.rfp_id === "RFP-S02.1-003"));
  assert.equal(run("clarify", requirementsPath, "--validate", path).code, 1);
  for (const d of doc.decisions) Object.assign(d, { state: "decided", decision: "default", decided_by: "reviewer", rationale: "documented" });
  writeJson(path, doc);
  assert.equal(run("clarify", requirementsPath, "--validate", path).code, 0);
});

test("clarify keeps recorded answers on rerun", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  run("clarify", requirementsPath, "--out", out);
  const doc = readJson(join(out, "decisions.json"));
  Object.assign(doc.decisions[0], { state: "na", decision: "d", decided_by: "r", rationale: "x" });
  writeJson(join(out, "decisions.json"), doc);
  run("clarify", requirementsPath, "--out", out);
  assert.equal(readJson(join(out, "decisions.json")).decisions[0].state, "na");
});

test("plan maps everything and detects gaps", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  assert.equal(run("plan", requirementsPath, "--out", out).code, 0);
  const plan = readJson(join(out, "plan.json"));
  assert.equal(plan.chunks.reduce((n, c) => n + c.requirement_ids.length, 0), 15);
  plan.chunks[0].requirement_ids.pop();
  writeJson(join(out, "broken.json"), plan);
  assert.equal(run("plan", requirementsPath, "--check", join(out, "broken.json")).code, 1);
});

test("implement scaffolds, validates and renders both directions", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  assert.equal(run("implement", "scaffold", requirementsPath, "--out", out).code, 0);
  assert.equal(run("implement", "validate", requirementsPath, join(out, "xref.json")).code, 0);
  assert.equal(run("implement", "render", requirementsPath, XREF, "--out", out).code, 0);
  const md = readFileSync(join(out, "xref.md"), "utf8");
  const html = readFileSync(join(out, "xref.html"), "utf8");
  assert.match(md, /#addr-A-/);
  assert.match(html, /href="#RFP-S02-002"/);
  assert.match(html, /href="#addr-B-/);
});

test("verify passes on the example cross-reference", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  assert.equal(run("verify", requirementsPath, XREF, "--addresses", ADDRESSES, "--out", out).code, 0);
  assert.equal(readJson(join(out, "coverage-report.json")).pass, true);
});

test("verify reports every orphan on an empty cross-reference", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  run("implement", "scaffold", requirementsPath, "--out", out);
  assert.equal(run("verify", requirementsPath, join(out, "xref.json"), "--out", out).code, 1);
  assert.equal(readJson(join(out, "coverage-report.json")).summary.failures.unlinked, 14);
});

test("verify detects dangling ids and addresses, empty commentary, stale hashes", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  const bad = readJson(XREF);
  bad.entries.push({ rfp_id: "RFP-S99-001", acceptance: { criterion: "x" }, links: [] });
  bad.entries[2].links[0].address = "§99";
  bad.entries[3].links[0].commentary = " ";
  bad.entries[4].links = [];
  bad.entries[5].rfp_hash = "deadbeef";
  writeJson(join(out, "bad.json"), bad);
  assert.equal(run("verify", requirementsPath, join(out, "bad.json"), "--addresses", ADDRESSES, "--out", out).code, 1);
  const { failures } = readJson(join(out, "coverage-report.json")).summary;
  assert.deepEqual(
    [failures.dangling_rfp_id, failures.dangling_address, failures.empty_commentary, failures.unlinked, failures.stale],
    [1, 1, 1, 1, 1],
  );
});

