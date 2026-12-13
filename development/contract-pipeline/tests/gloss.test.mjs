import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clauseGloss, requirementGloss, titleLabel } from "../lib/web/labels.mjs";
import { markerHtml } from "../lib/web/markers.mjs";
import { PRINT_CSS } from "../lib/web/print.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

const clauses = (list) => new Map(list.map((c) => [c.address, { level: 2, title: "", ...c }]));

test("title labels keep titles of up to 3 words and cut after ; : or a parenthesis", () => {
  assert.equal(titleLabel("Fee and Payment"), "Fee and Payment");
  assert.equal(titleLabel("Existing System; Engineering Responsibility"), "Existing System");
  assert.equal(titleLabel("Inspections (C2-7)"), "Inspections");
  assert.equal(titleLabel("AI Tools and Data Handling"), "");
});

test("clause gloss: explicit override, own title, then the enclosing section title; never a guess", () => {
  const doc = { name: "D", subpages: [], clauses: clauses([{ address: "§1", title: "Purpose" }, { address: "§1.1", level: 3 }, { address: "§2", title: "AI Tools and Data Handling" }, { address: "§2.1", level: 3 }]) };
  const get = (a, o) => clauseGloss(doc, doc.clauses.get(a), o);
  assert.equal(get("§1"), "Purpose");
  assert.equal(get("§1.1"), "Purpose");
  assert.equal(get("§2"), "");
  assert.equal(get("§2.1"), "");
  assert.equal(get("§2", { "D:§2": "AI tools" }), "AI tools");
  assert.equal(get("§2.1", { "D:§2": "AI tools" }), "AI tools");
});

test("requirement gloss comes from short_label, then the labels file, else empty", () => {
  assert.equal(requirementGloss({ id: "R1", short_label: "Jobs" }, { R1: "x" }), "Jobs");
  assert.equal(requirementGloss({ id: "R1" }, { R1: "Clients" }), "Clients");
  assert.equal(requirementGloss({ id: "R2" }, {}), "");
});

test("markers lead with the label, then the ID, then comma-separated destinations; print keeps markers visible", () => {
  const html = markerHtml([{ href: "x.html", id: "S01-001", gloss: "Jobs", dests: ["C1 §6", "C2 §3"], kind: "met" }]);
  assert.match(html, />Jobs<\/span><span class="xr-dot"> · <\/span>S01-001<span class="xr-dot">: <\/span>C1 §6<span class="xr-dot">, <\/span>C2 §3<\/a>/);
  assert.doesNotMatch(markerHtml([{ href: "x.html", id: "S05-002", kind: "hard" }]), /xr-gloss|xr-dot/);
  assert.doesNotMatch(PRINT_CSS, /\.xr-refs[^{]*\{display:none/);
  assert.match(PRINT_CSS, /\.xr-more::details-content/);
});

test("--labels adds glosses on rfp and contract pages without touching document text", () => {
  const { requirementsPath } = dissected();
  const doc = JSON.parse(readFileSync(requirementsPath, "utf8"));
  const dir = tempDir();
  const labels = join(dir, "labels.json");
  writeFileSync(labels, JSON.stringify({ requirements: { [doc.requirements[0].id]: "Zed label" }, clauses: { "A:§2": "Scope tag" } }));
  const out = join(dir, "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + join(EXAMPLES, "docs", "b.md");
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--labels", labels, "--out", out);
  assert.equal(result.code, 0, result.stderr + result.stdout);
  const pages = ["contracts/a.html", "contracts/b.html"].map((p) => readFileSync(join(out, p), "utf8")).join("");
  assert.match(pages, /xr-gloss">Zed label</);
  const rfp = readFileSync(join(out, "rfp.html"), "utf8");
  assert.match(rfp, /xr-gloss">Zed label<\/span><span class="xr-dot"> · <\/span>S\d+[^<]*<span class="xr-dot">: <\/span>[^<]*§/);
  assert.doesNotMatch(rfp, /Scope tag/);
});
