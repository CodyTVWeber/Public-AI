import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderBrowse } from "../lib/web/browse.mjs";
import { renderDefs } from "../lib/web/def-pages.mjs";
import { REF_CSS, refCard, snippet, statusBadge } from "../../../shared/knowledge/ref-ui.mjs";
import { groupOf } from "../lib/web/def-model.mjs";
import { EXAMPLES, SYNTHETIC_RFP, dissected, run, tempDir } from "./support.mjs";

const EXTRA_A = "\n## §9 Chunks\n\n- W1: Written findings chunk.\n- Q1: First competing definition.\n- U1: Defined but never used.\n";
const EXTRA_B = "\n## §9 Uses\n\nChunk W1 delivers the findings; see also W1 in Section 2. Z9 is cited but never defined.\n\n- Q1: Second competing definition.\n";

function build() {
  const { requirementsPath } = dissected();
  const dir = tempDir();
  writeFileSync(join(dir, "a.md"), readFileSync(join(EXAMPLES, "docs", "a.md"), "utf8") + EXTRA_A);
  writeFileSync(join(dir, "b.md"), readFileSync(join(EXAMPLES, "docs", "b.md"), "utf8") + EXTRA_B);
  const out = join(dir, "site");
  const docs = "A=" + join(dir, "a.md") + ",B=" + join(dir, "b.md");
  const result = run("web", "--requirements", requirementsPath, "--xref", join(EXAMPLES, "xref.json"), "--docs", docs, "--rfp", SYNTHETIC_RFP, "--defs", join(dir, "a.md") + "," + join(dir, "b.md"), "--out", out);
  return { result, out, read: (p) => readFileSync(join(out, p), "utf8") };
}

test("definition references build defs.html and def/<id>.html separate from requirements", () => {
  const { result, out, read } = build();
  assert.equal(result.code, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /defs=\d+ defs_ok=\d+ defs_dangling=\d+ defs_duplicate=1/);
  const defs = read("defs.html");
  assert.match(defs, /<h1>Definition References Browser<\/h1>/);
  for (const label of ["All statuses", ">OK<", ">DANGLING<", ">DUPLICATE<", "All groups", 'data-filter="W"']) assert.ok(defs.includes(label), label);
  assert.match(defs, /href="def\/W1\.html">W1</);
  assert.ok(!/ID References/.test(defs));
  assert.ok(!read("browse.html").includes('href="def/'));
  assert.ok(existsSync(join(out, "def", "W1.html")));
});

test("def page shows canonical definition, every reference with deep links, and status", () => {
  const { read } = build();
  const w1 = read("def/W1.html");
  assert.match(w1, /<h1>Definition Reference · <code>W1<\/code><\/h1>/);
  assert.match(w1, /refstate-OK">OK</);
  assert.match(w1, /1:N Definition Reference/);
  assert.match(w1, /href="\.\.\/defs\.html#def-W1"/);
  assert.match(w1, /<h2>Canonical Definition<\/h2>[\s\S]*href="\.\.\/contracts\/a\.html#s9"[\s\S]*Written findings chunk/);
  assert.match(w1, /Referenced In \(1 place\)[\s\S]*href="\.\.\/contracts\/b\.html#s9"[\s\S]*<mark>W1<\/mark>/);
  assert.match(read("def/Q1.html"), /refstate-DUPLICATE">DUPLICATE<[\s\S]*2 competing canonical definitions/);
  assert.match(read("def/Z9.html"), /refstate-DANGLING">DANGLING<[\s\S]*no canonical definition was found/);
  assert.match(read("def/U1.html"), /Referenced In \(0 places\)[\s\S]*defined but never referenced/);
});

test("nav and index link both referencing systems", () => {
  const { read } = build();
  for (const p of ["index.html", "browse.html", "matrix.html", "defs.html", "def/W1.html", "contracts/a.html"]) {
    const html = read(p);
    assert.match(html, /href="(\.\.\/)?browse\.html"[^>]*>Requirements refs<\/a><a href="(\.\.\/)?defs\.html"[^>]*>Definition refs</, p);
  }
  assert.match(read("index.html"), /Open the Definition References Browser/);
});

test("both browsers reuse the shared referencing renderer", () => {
  const card = refCard({ anchor: "x-1", cls: "refstate-ok", data: { status: "ok" }, search: "X1 Text", href: "def/X1.html", id: "X1", label: "", badges: statusBadge("OK"), text: "t", rows: [["Defined in", "a"]] });
  assert.match(card, /^<article class="bi refstate-ok" id="x-1" data-status="ok" data-text="x1 text">/);
  assert.match(snippet("- W1: a W10 b W1", "W1"), /^<mark>W1<\/mark>: a W10 b <mark>W1<\/mark>$/);
  assert.ok(REF_CSS.includes(".refstate-DUPLICATE"));
  const model = { docs: [], items: [], marker: "c", defs: { items: [], summary: { total: 0, ok: 0, dangling: 0, duplicate: 0 } } };
  for (const html of [renderBrowse(model), renderDefs(model)]) assert.match(html, /<div class="browse-tools"><input id="bq"[\s\S]*Showing <span id="bn">0<\/span>/);
  assert.deepEqual(["W1", "C2-9", "c1-01", "C1 §2.1", "Exhibit A item 7"].map(groupOf), ["W", "C2", "c1", "C1 §", "Exhibit A"]);
});
