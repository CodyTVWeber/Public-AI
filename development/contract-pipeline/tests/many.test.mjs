import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkItems } from "../lib/web/check-items.mjs";
import { citationErrors, citesOf } from "../lib/cites.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

const STYLED = [
  '<!doctype html><html><head><title>B</title></head><body><main><article class="contract">',
  '<div data-address="§1"><p>Intro one.</p><div data-subpage="P1" data-subpage-title="Part one"><aside class="web-only parent-only"><a href="p1.html">card</a></aside><aside class="web-only sub-only">head</aside><div class="web-hide"><p>Part one words.</p></div></div><span data-xref-slot="§1"></span></div>',
  '<div class="sub-grid"><div data-address="§2" data-subpage="P2"><aside class="web-only parent-only"><a href="p2.html">card</a></aside><div class="web-hide"><p>Two words.</p></div><span data-xref-slot="§2"></span></div></div>',
  "</article></main></body></html>",
].join("");

function build(mutate = (doc) => doc) {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  const doc = mutate(JSON.parse(readFileSync(requirementsPath, "utf8")));
  const reqPath = join(dir, "requirements.json");
  writeFileSync(reqPath, JSON.stringify(doc));
  const styled = join(dir, "b.html");
  writeFileSync(styled, STYLED);
  const out = join(dir, "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + styled;
  const result = run("web", "--requirements", reqPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out);
  return { result, out, doc, read: (p) => readFileSync(join(out, p), "utf8") };
}

function addCitation(doc) {
  const [a] = doc.requirements;
  const b = doc.requirements.find((r) => r.section !== a.section);
  a.citations = [{ section: b.section, line: b.line, text: b.text }];
  return doc;
}

test("citations: backward compatible, anchors per citing section, validation", () => {
  assert.deepEqual(citesOf({ id: "R1", section: "S1", line: 3, text: "t" }).map((c) => c.anchor), ["R1"]);
  assert.deepEqual(citesOf({ id: "R1", section: "S1", line: 3, text: "t", citations: [{ section: "S2", line: 9 }] }).map((c) => [c.anchor, c.section]), [["R1", "S1"], ["R1--c2", "S2"]]);
  assert.equal(citationErrors([{ id: "R1", section: "S1", line: 3, citations: [{ line: 4 }] }]).length, 1);
  assert.equal(citationErrors([{ id: "R1", section: "S1", line: 3, citations: [{ section: "S1", line: 3 }] }]).length, 1);
  assert.equal(citationErrors([{ id: "R1", section: "S1", line: 3, citations: "x" }]).length, 1);
});

test("many-to-many: one requirement cited by two RFP sections links both ways; one section carries many requirements", () => {
  const { result, out, doc, read } = build(addCitation);
  assert.equal(result.code, 0, result.stderr + result.stdout);
  const [a] = doc.requirements;
  const file = "xref/" + a.id.replace(/[^A-Za-z0-9._-]/g, "_") + ".html";
  const rfp = read("rfp.html");
  for (const anchor of [a.id, a.id + "--c2"]) {
    assert.match(rfp, new RegExp('<span id="' + anchor + '" class="req-anchor">'));
    assert.match(read(file), new RegExp('href="\\.\\./rfp\\.html#' + anchor + '" class="back"'));
    assert.match(read("matrix.html"), new RegExp('href="rfp\\.html#' + anchor + '"'));
  }
  const second = doc.requirements.find((r) => r.section !== a.section);
  const sectionReqs = doc.requirements.filter((r) => r.section === second.section).length + 1;
  assert.ok(sectionReqs >= 2);
  assert.equal(checkItems(out).missing.length, 0);
  writeFileSync(join(out, file), read(file).replace('href="../rfp.html#' + a.id + '--c2" class="back"', 'href="../rfp.html" class="back"'));
  assert.ok(checkItems(out).missing.some((g) => g.from === "rfp.html#" + a.id + "--c2"));
});

test("sub-pages: each data-subpage element gets its own page with strip, back-link, markers and skins", () => {
  const { result, read } = build();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  const parent = read("contracts/b.html");
  const p1 = read("contracts/p1.html");
  const p2 = read("contracts/p2.html");
  assert.ok(parent.includes("Part one words.") && parent.includes('href="p1.html"') && !parent.includes("sub-only"));
  assert.ok(p1.includes("Part one words.") && !p1.includes("parent-only") && p1.includes("sub-only") && !p1.includes("Two words."));
  assert.match(p1, /<a class="sub-back" href="b\.html">← Back to B<\/a>/);
  assert.match(p1, /href="p2\.html">P2 →<\/a>/);
  assert.match(p2, /href="p1\.html">← P1<\/a>/);
  assert.match(p1, /<body class="mk-c skin-web subpage/);
  assert.match(p1, /class="skin-tog"/);
  assert.match(p1, /<article class="contract"><div data-address="§1"/);
  assert.match(parent, /\.skin-web:not\(\.subpage\) \.web-hide\{display:none!important\}/);
});
