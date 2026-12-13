import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkSite } from "../lib/web/check.mjs";
import { companionBar } from "../lib/web/companion.mjs";
import { findChrome, printHtml } from "../lib/web/print.mjs";
import { SKIN_CSS } from "../lib/web/skins.mjs";
import { parseStyledDoc } from "../lib/web/styled.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

const STYLED = '<!doctype html><html><head><title>B</title></head><body><main><h2 data-address="§1">1</h2><p>One.</p><aside class="web-only panel"><p>Diagram words.</p></aside><span data-xref-slot="§1"></span><div data-address="§2"><p>Two.</p></div></main></body></html>';

function build(extra = []) {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  const styled = join(dir, "b.html");
  writeFileSync(styled, STYLED);
  const out = join(dir, "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + styled;
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out, ...extra);
  return { result, out, read: (p) => readFileSync(join(out, p), "utf8") };
}

test("web-only content hides in legal, plain and print; stays in web", () => {
  assert.match(SKIN_CSS, /\.skin-legal \.web-only,\.skin-plain \.web-only\{display:none!important\}/);
  assert.match(SKIN_CSS, /@media print\{\.web-only,nav\.top,\.xw-nav,\.skin-tog,\.view-tog/);
  assert.doesNotMatch(SKIN_CSS, /\.skin-web \.web-only/);
  assert.match(printHtml("<html><head></head><body></body></html>"), /\.web-only/);
});

test("web-only asides are excluded from clause text", () => {
  const doc = parseStyledDoc("B", STYLED);
  const all = [...doc.clauses.values()].map((c) => c.body.join(" ")).join(" ");
  assert.ok(!all.includes("Diagram words"), all);
  assert.ok(all.includes("One."));
});

test("companion bar: Open PDF link and Print button, no HTML/PDF toggle and Print button that prints the PDF", () => {
  const bar = companionBar("c1.pdf");
  assert.doesNotMatch(bar, /data-view|<iframe/);
  assert.match(bar, /<a class="pdf-open" href="c1\.pdf">Open PDF<\/a><button type="button" class="pdf-print">Print<\/button>/);
  assert.match(bar, /contentWindow\.print\(\)/);
  assert.match(bar, /window\.open\(pdf/);
  assert.equal(companionBar(null), "");
});

test("printHtml skips its own page numbers when the document already prints counter(pages)", () => {
  assert.match(printHtml("<html><head></head><body></body></html>"), /counter\(pages\)/);
  const own = "<html><head><style>@page{@bottom-center{content:counter(page) \"/\" counter(pages)}}</style></head><body></body></html>";
  assert.equal(printHtml(own).match(/counter\(pages\)/g).length, 1);
  const off = own.replace("<style>", '<style data-skin-web media="not all">');
  assert.equal(printHtml(off).match(/counter\(pages\)/g).length, 2);
});

test("without --pdf there is no view toggle", () => {
  const { result, read } = build();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  for (const p of ["rfp.html", "contracts/a.html", "contracts/b.html"]) assert.ok(!read(p).includes('class="view-tog"'), p);
});

test("--pdf writes a companion PDF beside every document page, links it, and the checker requires it", { skip: findChrome() ? false : "no headless Chrome" }, () => {
  const { result, out, read } = build(["--pdf"]);
  assert.equal(result.code, 0, result.stderr + result.stdout);
  for (const [page, pdf] of [["rfp.html", "rfp.pdf"], ["contracts/a.html", "contracts/a.pdf"], ["contracts/b.html", "contracts/b.pdf"]]) {
    assert.equal(readFileSync(join(out, pdf)).subarray(0, 5).toString(), "%PDF-", pdf);
    assert.match(read(page), new RegExp('data-pdf="' + pdf.split("/").pop().replace(".", "\\.") + '"'));
    assert.doesNotMatch(read(page), /pdf-view|data-view/);
    assert.match(read(page), /<a class="pdf-open" href="/);
  }
  assert.equal(checkSite(out).broken.length, 0);
  rmSync(join(out, "contracts/a.pdf"));
  assert.ok(!existsSync(join(out, "contracts/a.pdf")));
  assert.ok(checkSite(out).broken.some((b) => JSON.stringify(b).includes("a.pdf")));
});
