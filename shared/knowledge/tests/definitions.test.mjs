import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { collectDocs, createDefinitionIndex, definitionRows, formatRow, noteOf } from "../definitions.mjs";
import { createIdPatterns } from "../id-patterns.mjs";
import { createKinds } from "../kinds.mjs";

const rowsFor = (index, options) => {
  const kinds = createKinds();
  kinds.define("systems", { title: "System References", cardinality: "1:N" });
  return definitionRows(kinds.check("systems", index.nodes(options)));
};

test("one canonical definition with many uses is OK", () => {
  const index = createDefinitionIndex();
  index.define("billing", "systems.md top", { canonical: true });
  index.use("billing", "flows.md checkout", { beyondDefinition: true });
  index.use("billing", "flows.md refund", { beyondDefinition: true });
  assert.deepEqual(rowsFor(index), [{ id: "billing", used: ["flows.md checkout", "flows.md refund"], defined: ["systems.md top"], status: "OK" }]);
});

test("used but never defined, defined but never used, and defined twice are reported", () => {
  const index = createDefinitionIndex();
  index.use("search", "flows.md checkout");
  index.define("audit", "systems.md top", { canonical: true });
  index.define("ledger", "systems.md a", { canonical: true });
  index.define("ledger", "legacy.md a", { canonical: true });
  index.use("ledger", "flows.md refund", { beyondDefinition: true });
  const status = Object.fromEntries(rowsFor(index).map((r) => [r.id, r.status]));
  assert.deepEqual(status, { audit: "DANGLING", ledger: "DUPLICATE", search: "DANGLING" });
});

test("a use beyond the defining line replaces the definition-only row; hidden ids and aliases plug in", () => {
  const index = createDefinitionIndex();
  index.define("gateway", "a.md top", { canonical: true });
  index.use("gateway", "a.md top", { beyondDefinition: true });
  index.define("edge-1", "a.md edges");
  index.use("Edge One", "b.md top");
  index.define("private-note", "a.md top");
  const rows = rowsFor(index, { aliasesOf: (id) => (id === "edge-1" ? ["Edge One"] : []), hidden: (id) => id === "private-note" });
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(byId["edge-1"].status, "OK");
  assert.equal(byId["private-note"], undefined);
  assert.equal(byId.gateway.status, "OK");
});

test("notes keep the text of each definition and use, falling back to the section note", () => {
  const index = createDefinitionIndex();
  index.setNoteText("Billing charges cards");
  index.define("billing", "systems.md top");
  index.setNote({ role: "sec", id: "", where: "flows.md checkout" }, "Checkout flow");
  index.use("billing", "flows.md checkout", { note: "pays via billing" });
  assert.equal(noteOf(index.notes, { role: "def", id: "billing", where: "systems.md top" }), "Billing charges cards");
  assert.equal(noteOf(index.notes, { role: "use", id: "billing", where: "flows.md checkout" }), "pays via billing");
  assert.equal(noteOf(index.notes, { role: "use", id: "other", where: "flows.md checkout" }), "Checkout flow");
});

test("rows format as id | used | defined | status", () => {
  assert.equal(formatRow({ id: "a", used: [], defined: ["x"], status: "DANGLING" }), "a | - | x | DANGLING");
});

test("id patterns are built from one id shape: ranges expand, ignored ids drop, definition lines match", () => {
  const p = createIdPatterns(String.raw`[A-Z]\d{1,3}`, { ignore: ["Q9"] });
  assert.deepEqual(p.idsIn("see S1 to S3, Q9 and T7."), ["S1", "S2", "S3", "T7"]);
  assert.equal(p.LIST_DEF_RE.exec("- S1: Billing")[1], "S1");
  assert.equal(p.PIPE_ROW_DEF_RE.exec("| S2 | Ledger |")[1], "S2");
  assert.deepEqual([...("(S1, S2)".matchAll(p.PAREN_DEF_RE))].map((m) => m[1]), ["S1, S2"]);
  assert.ok(p.ID_EXACT.test("S10") && !p.ID_EXACT.test("S1x"));
});

test("collectDocs lists top-level text files of a directory and honors skip", () => {
  const dir = mkdtempSync(join(tmpdir(), "knowledge-docs-"));
  mkdirSync(join(dir, "sub"));
  for (const name of ["b.md", "a.txt", "c.json", "SKIP.md"]) writeFileSync(join(dir, name), "x");
  const names = collectDocs([dir], { skip: (n) => n.startsWith("SKIP") }).map((f) => f.slice(dir.length + 1));
  assert.deepEqual(names, ["a.txt", "b.md"]);
});
