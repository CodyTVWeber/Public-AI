import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findChrome, preFontPt, printHtml } from "../lib/web/print.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

const STYLED = '<!doctype html><html><head><title>B</title><style>.p{color:red}</style><link rel="stylesheet" href="data:text/css,i{}"></head><body><main class="wrap"><h2 data-address="§1">1</h2><p>One.</p><span data-xref-slot="§1"></span><div data-address="§2"><p>Two.</p></div></main></body></html>';

function build(extra = []) {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  const styled = join(dir, "b.html");
  writeFileSync(styled, STYLED);
  const out = join(dir, "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + styled;
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out, ...extra);
  const read = (p) => readFileSync(join(out, p), "utf8");
  return { result, read };
}

const PAGES = ["rfp.html", "contracts/a.html", "contracts/b.html"];
const bodyClass = (html) => html.match(/<body class="([^"]*)"/)[1].split(" ");
const invariant = (html) => html.replace(/<body class="[^"]*"/, "<body").replace(/ media="[^"]*"/g, "").replace(/data-default="\w+"/g, "").replace(/ class="on"/g, "");

test("default skins: rfp legal, Markdown docs legal, styled html docs web", () => {
  const { result, read } = build();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  assert.ok(bodyClass(read("rfp.html")).includes("skin-legal"));
  assert.ok(bodyClass(read("contracts/a.html")).includes("skin-legal"));
  assert.ok(bodyClass(read("contracts/b.html")).includes("skin-web"));
  assert.match(read("contracts/b.html"), /<style data-skin-web media="all">\.p\{color:red\}<\/style><link data-skin-web rel="stylesheet" href="data:text\/css,i\{\}" media="all">/);
  assert.match(read("contracts/b.html"), /<main class="doc-body wrap">/);
});

test("--skins sets each document's starting skin and every document page has the toggle", () => {
  const { result, read } = build(["--skins", "rfp=plain,A=web,B=legal"]);
  assert.equal(result.code, 0, result.stderr + result.stdout);
  assert.ok(bodyClass(read("rfp.html")).includes("skin-plain"));
  assert.ok(bodyClass(read("contracts/a.html")).includes("skin-web"));
  assert.ok(bodyClass(read("contracts/b.html")).includes("skin-legal"));
  assert.match(read("contracts/b.html"), /<style data-skin-web media="not all">/);
  for (const [page, key] of [["rfp.html", "rfp"], ["contracts/a.html", "A"], ["contracts/b.html", "B"]]) {
    const html = read(page);
    assert.match(html, new RegExp('<span class="skin-tog" role="group" aria-label="Skin" data-doc="' + key + '"'));
    for (const s of ["web", "legal", "plain"]) assert.match(html, new RegExp('<button type="button" data-skin="' + s + '"'));
    assert.match(html, /localStorage\.setItem\(k,s\)/);
    assert.match(html, /classList\.toggle\("skin-"\+x,x===s\)/);
  }
  for (const page of ["index.html", "matrix.html"]) assert.doesNotMatch(read(page), /skin-tog/);
  assert.match(read("style.css"), /\.skin-web \.legal\.doc-body\{[\s\S]*body\.skin-legal\{[\s\S]*\.skin-plain \.doc-body,/);
});

test("cross-reference markers, anchors and links are identical in every skin", () => {
  const builds = ["web", "legal", "plain"].map((s) => build(["--skins", "rfp=" + s + ",A=" + s + ",B=" + s]).read);
  for (const page of PAGES) {
    const [web, legal, plain] = builds.map((read) => invariant(read(page)));
    assert.equal(web, legal, page);
    assert.equal(web, plain, page);
    assert.match(web, /class="xr-refs"/);
  }
  assert.equal(builds[0]("matrix.html"), builds[2]("matrix.html"));
});

test("unknown skins are rejected", () => {
  assert.equal(build(["--skins", "A=fancy"]).result.code, 2);
});

test("print html hides web chrome, keeps content and adds page rules", () => {
  const html = printHtml(STYLED, { header: 'Doc "B"' });
  assert.match(html, /@page\{size:Letter;margin:/);
  assert.match(html, /counter\(page\) " of " counter\(pages\)/);
  assert.match(html, /@top-right\{content:"Doc \\"B\\""/);
  assert.match(html, /\.xw-nav,\.skin-tog/);
  assert.match(html, /\.xr-refs\{font-size:7\.5pt/);
  assert.doesNotMatch(html, /\.xw-nav,\.xr-refs/);
  assert.match(html, /break-inside:avoid/);
  assert.doesNotMatch(html, /data-xref-slot/);
  assert.match(html, /<p>Two\.<\/p>/);
  assert.doesNotMatch(printHtml(STYLED, { pageNumbers: false }), /counter\(pages\)/);
  assert.equal(preFontPt("<pre>" + "x".repeat(200) + "</pre>"), 4);
  assert.equal(preFontPt("<p>none</p>"), 8.5);
});

test("pdf.mjs prints a document to a non-empty PDF", { skip: findChrome() ? false : "no headless Chrome" }, () => {
  const dir = tempDir();
  writeFileSync(join(dir, "b.html"), STYLED);
  const out = join(dir, "pdf", "b.pdf");
  const result = run("pdf", "--html", join(dir, "b.html"), "--out", out, "--header", "B");
  assert.equal(result.code, 0, result.stderr + result.stdout);
  assert.ok(existsSync(out) && statSync(out).size > 500);
  assert.equal(readFileSync(out).subarray(0, 5).toString(), "%PDF-");
  assert.equal(run("pdf", "--out", out).code, 2);
});

test("color semantics: red text marks mandatory, green marks met, no alert styling", () => {
  const { read } = build(["--skins", "rfp=plain,A=plain,B=plain"]);
  const css = read("style.css");
  assert.match(css, /\.badge\.hard\{color:var\(--hard\)\}/);
  assert.match(css, /\.st-linked,\.ls-covered\{color:var\(--ok\)\}/);
  assert.match(css, /\.xr-refs a\.xr-hard\{color:#b42318!important\}\.xr-refs a\.xr-met\{color:#067647!important\}/);
  assert.doesNotMatch(css, /\.badge\.hard\{[^}]*(background|border)/);
  assert.doesNotMatch(css, /\.warning\{[^}]*background/);
  assert.match(read("rfp.html"), /<a class="xr xr-hard" href="xref\//);
  assert.match(read("contracts/a.html"), /<a class="xr xr-met" href="\.\.\/xref\//);
  assert.doesNotMatch(read("matrix.html"), /WARNING|line-through|class="state st-linked"[^>]*>linked</);
  assert.match(read("matrix.html"), /class="state st-linked" title="linked">✓ met</);
});
