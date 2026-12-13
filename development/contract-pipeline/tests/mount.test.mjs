import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkSite } from "../lib/web/check.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

function portal() {
  const dir = join(tempDir(), "portal");
  mkdirSync(join(dir, "docs", "pages"), { recursive: true });
  mkdirSync(join(dir, "pdf"), { recursive: true });
  writeFileSync(join(dir, "INDEX.html"), '<html><head><title>Companion portal</title></head><body><p>Fifteen pages of diagrams.</p><a href="docs/pages/one.html">one</a> <a href="pdf/one.pdf">pdf</a></body></html>');
  writeFileSync(join(dir, "docs", "pages", "one.html"), '<html><body><a href="../../INDEX.html">home</a><svg viewBox="0 0 10 10"><rect width="5" height="5"/></svg><a href="#x">x</a><p id="x">x</p></body></html>');
  writeFileSync(join(dir, "pdf", "one.pdf"), "%PDF-1.4");
  return dir;
}

function build(extra) {
  const { requirementsPath } = dissected();
  const out = join(tempDir(), "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + join(EXAMPLES, "docs", "b.md");
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out, ...extra);
  return { out, result };
}

test("--mount copies a companion portal unchanged and lists it in the library", () => {
  const src = portal();
  const { out, result } = build(["--mount", "review-pack=" + src]);
  assert.equal(result.code, 0, result.stderr + result.stdout);
  for (const f of ["INDEX.html", "docs/pages/one.html", "pdf/one.pdf"]) assert.ok(existsSync(join(out, "packages", "review-pack", f)), f);
  assert.equal(readFileSync(join(out, "packages", "review-pack", "docs", "pages", "one.html"), "utf8"), readFileSync(join(src, "docs", "pages", "one.html"), "utf8"));
  const index = readFileSync(join(out, "index.html"), "utf8");
  assert.match(index, /<a class="book" href="packages\/review-pack\/INDEX\.html"><span class="kicker">Companion package · 2 pages<\/span><strong>Companion portal<\/strong>/);
  assert.deepEqual(checkSite(out).broken, []);
});

test("broken links inside a mounted portal fail the build; missing portal dirs are input errors", () => {
  const src = portal();
  writeFileSync(join(src, "docs", "pages", "two.html"), '<a href="gone.html">gone</a>');
  const { result } = build(["--mount", "p=" + src]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /packages\/p\/docs\/pages\/two\.html/);
  assert.equal(build(["--mount", "p=" + join(src, "nope")]).result.code, 3);
});

