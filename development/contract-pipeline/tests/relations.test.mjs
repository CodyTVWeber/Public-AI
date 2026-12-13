import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { checkRelation, defineRelation, relationNames, relationType, summarizeRelation } from "../lib/relations.mjs";
import { EXAMPLES, dissected, readJson, run, tempDir } from "./support.mjs";

const XREF = join(EXAMPLES, "xref.json");
const ADDRESSES = join(EXAMPLES, "addresses.json");
const statuses = (name, nodes) => Object.fromEntries(checkRelation(name, nodes).map((r) => [r.id, r.status]));

function docs(files) {
  const dir = tempDir();
  mkdirSync(join(dir, "docs"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, "docs", name), text);
  return join(dir, "docs");
}

test("registry holds requirements as M:N and definitions as 1:N", () => {
  assert.deepEqual(relationNames().slice(0, 2), ["requirements", "definitions"]);
  assert.equal(relationType("requirements").cardinality, "M:N");
  assert.equal(relationType("requirements").title, "Requirements References");
  assert.equal(relationType("definitions").cardinality, "1:N");
  assert.equal(relationType("definitions").title, "Definition References");
  assert.throws(() => relationType("nope"), /unknown relation/);
});

test("defineRelation adds a swappable type and rejects bad input", () => {
  defineRelation("tickets", { title: "Ticket References", cardinality: "1:1" });
  assert.equal(relationType("tickets").singleMember, true);
  assert.throws(() => defineRelation("tickets", { title: "x", cardinality: "1:1" }), /already defined/);
  assert.throws(() => defineRelation("bad", { title: "x", cardinality: "N:1" }), /unknown cardinality/);
  assert.equal(statuses("tickets", [{ id: "T1", anchors: ["a"], members: ["x", "y"] }]).T1, "DUPLICATE");
});

test("requirements (M:N) accepts many members, shared members and flags unlinked", () => {
  const nodes = [
    { id: "R1", anchors: ["RFP"], members: ["C1 A", "C2 B"] },
    { id: "R2", anchors: ["RFP"], members: ["C1 A"] },
    { id: "R3", anchors: ["RFP"], members: [] },
    { id: "R4", anchors: ["RFP"], members: [], needsUse: false },
  ];
  assert.deepEqual(statuses("requirements", nodes), { R1: "OK", R2: "OK", R3: "DANGLING", R4: "OK" });
  const s = summarizeRelation("requirements", nodes);
  assert.equal(s.cardinality, "M:N");
  assert.equal(s.multi_member, 1);
  assert.equal(s.multi_anchor, 1);
  assert.equal(s.dangling, 1);
  assert.equal(s.duplicate, 0);
});

test("definitions (1:N) allows many references, fails on duplicate or missing definition", () => {
  const nodes = [
    { id: "D1", anchors: ["a §1"], members: ["a §2", "b §3", "b §4"] },
    { id: "D2", anchors: ["a §1", "b §2"], members: ["a §3"] },
    { id: "D3", anchors: [], members: ["a §3"] },
    { id: "D4", anchors: ["a §1"], members: [] },
    { id: "D5", anchors: ["a §1"], members: [], needsUse: false },
  ];
  assert.deepEqual(statuses("definitions", nodes), { D1: "OK", D2: "DUPLICATE", D3: "DANGLING", D4: "DANGLING", D5: "OK" });
  const s = summarizeRelation("definitions", nodes);
  assert.equal(s.cardinality, "1:N");
  assert.deepEqual([s.ok, s.dangling, s.duplicate], [2, 2, 1]);
});

test("verify --refs fails on a duplicate canonical heading definition", () => {
  const text = "# A\n\n## C2-1 Alpha\n\nText.\n\n## C2-1 Alpha again\n\nSee C2-1.\n";
  const r = run("verify", "--refs", docs({ "a.md": text }), "--summary");
  assert.equal(r.code, 1);
  assert.match(r.stdout, /^C2-1 \|.*\| DUPLICATE$/m);
  assert.match(r.stderr, /type=definitions cardinality=1:N .*duplicate=1/);
});

test("verify --refs fails on a duplicate list definition", () => {
  const text = "# A\n\n## §1 {1.} Terms\n\n- D1: First.\n- D1: Second.\n\nD1 applies.\n";
  const r = run("verify", "--refs", docs({ "a.md": text }));
  assert.equal(r.code, 1);
  assert.match(r.stdout, /^D1 \|.*\| DUPLICATE$/m);
});

test("verify --refs fails on a missing definition and passes one definition many uses", () => {
  const ok = "# A\n\n## §1 {1.} Terms\n\n- D1: First.\n\nD1 here.\n\n## §2 {2.} More\n\nD1 again and D1 once more.\n";
  assert.equal(run("verify", "--refs", docs({ "a.md": ok })).code, 0);
  const r = run("verify", "--refs", docs({ "a.md": ok + "\nD7 is used.\n" }));
  assert.equal(r.code, 1);
  assert.match(r.stdout, /^D7 \|.*\| - \| DANGLING$/m);
});

test("secondary table rows may repeat without a duplicate", () => {
  const text = "# A\n\n## §1 {1.} Chunks\n\n```\nK1   Alpha\nK1   Alpha again\n```\n\nK1 applies.\n";
  const r = run("verify", "--refs", docs({ "a.md": text }), "--all");
  assert.ok(!/DUPLICATE/.test(r.stdout), r.stdout);
});

test("verify report carries relations.requirements as M:N", () => {
  const { requirementsPath } = dissected();
  const out = tempDir();
  assert.equal(run("verify", requirementsPath, XREF, "--addresses", ADDRESSES, "--out", out).code, 0);
  const rel = readJson(join(out, "coverage-report.json")).relations.requirements;
  assert.equal(rel.cardinality, "M:N");
  assert.equal(rel.title, "Requirements References");
  assert.equal(rel.nodes, 15);
  assert.equal(rel.duplicate, 0);
});
