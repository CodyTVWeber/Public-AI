import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BROWSE_SCRIPT } from "../../../shared/knowledge/browse-script.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

function build() {
  const { requirementsPath } = dissected();
  const out = join(tempDir(), "site");
  const docs = "A=" + join(EXAMPLES, "docs", "a.md") + ",B=" + join(EXAMPLES, "docs", "b.md");
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--out", out);
  return { result, out, total: JSON.parse(readFileSync(requirementsPath, "utf8")).requirements.length };
}

test("browse page lists every requirement with cites, clauses, badges and filters", () => {
  const { result, out, total } = build();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  const html = readFileSync(join(out, "browse.html"), "utf8");
  assert.equal((html.match(/<article class="bi /g) ?? []).length, total);
  assert.match(html, new RegExp("Showing <span id=\"bn\">" + total + "</span> of " + total));
  for (const label of ["All", "Hard requirements", "Soft requirements", "All docs", ">RFP<", ">A<", ">B<"]) assert.ok(html.includes(label), label);
  assert.match(html, /<a class="cite" href="rfp\.html#RFP-/);
  assert.match(html, /<a class="met" href="contracts\/a\.html#/);
  assert.match(html, /href="xref\/RFP-[^"]+\.html">RFP-/);
  assert.match(html, /class="badge (hard|soft)">(Hard|Soft) requirement</);
});

test("every main view links to the browser", () => {
  const { out } = build();
  const pages = ["index.html", "matrix.html", "rfp.html", "browse.html", "contracts/a.html", ...readdirSync(join(out, "xref")).slice(0, 3).map((f) => "xref/" + f)];
  for (const p of pages) assert.match(readFileSync(join(out, p), "utf8"), /href="(\.\.\/)?browse\.html"[^>]*>Requirements refs</, p);
});

test("renamed UI strings: titles and headings say Requirements References", () => {
  const { out } = build();
  const read = (p) => readFileSync(join(out, p), "utf8");
  assert.match(read("browse.html"), /<title>[^<]*Requirements References Browser/);
  assert.match(read("browse.html"), /<h1>Requirements References Browser<\/h1>/);
  assert.match(read("matrix.html"), /<title>[^<]*Requirements References Matrix/);
  assert.match(read("matrix.html"), /<h1>Requirements References Matrix/);
  assert.match(read("index.html"), /Open the Requirements References Matrix/);
  const x = readdirSync(join(out, "xref"))[0];
  assert.match(read("xref/" + x), /<h1>Requirements Reference · /);
  assert.ok(!/Browse refs|Cross-reference index/.test(read("browse.html")));
});

test("browse script filters by tier, document and every search term", () => {
  assert.match(BROWSE_SCRIPT, /terms\.every/);
  assert.match(BROWSE_SCRIPT, /el\.dataset\[g\]/);
  assert.match(BROWSE_SCRIPT, /split\(" "\)\.includes\(sel\[g\]\)/);
  const calls = [];
  const items = [{ dataset: { tier: "hard", docs: "RFP C2", text: "google calendar integration c2" }, hidden: false }, { dataset: { tier: "soft", docs: "RFP C1", text: "quickbooks online c1" }, hidden: false }];
  const q = { value: "", addEventListener: () => {} };
  const out = { textContent: "" };
  const doc = { querySelectorAll: (s) => (s === ".bi" ? items : []), getElementById: (id) => (id === "bq" ? q : id === "bn" ? out : null) };
  const run = new Function("document", "addEventListener", "location", BROWSE_SCRIPT);
  run(doc, () => {}, { hash: "" });
  assert.equal(out.textContent, 2);
  q.value = "Google Calendar";
  const listeners = [];
  q.addEventListener = (e, f) => listeners.push(f);
  run(doc, () => {}, { hash: "" });
  assert.equal(out.textContent, 1);
  assert.equal(items[0].hidden, false);
  assert.equal(items[1].hidden, true);
  calls.length = 0;
});
