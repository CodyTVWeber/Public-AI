import assert from "node:assert/strict";
import test from "node:test";
import { MENU_CSS, menuHtml } from "../nav-menu.mjs";
import { evidenceHtml } from "../evidence-ref.mjs";
import { searchEntities } from "../entity-search.mjs";
import { sectionsOf } from "../markdown-sections.mjs";

const entity = (key, title, extra = {}) => ({ key, title, fields: [], text: "", ...extra });

test("the menu is one hamburger summary over exactly the given views, escaped", () => {
  const html = menuHtml([{ id: "flows", label: "Flows", href: "#/flows" }, { id: "x", label: "A & B", href: "#/x" }]);
  assert.equal((html.match(/<summary/g) ?? []).length, 1);
  assert.equal((html.match(/data-view=/g) ?? []).length, 2);
  assert.match(html, /A &amp; B/);
  assert.match(html, /☰/);
  assert.match(MENU_CSS, /details\.menu/);
});

test("evidence shows repo, commit, and file as the label, with the line range secondary", () => {
  const html = evidenceHtml("see (shop-api@df12147:src/shop/pricing.py:118-124) here");
  assert.match(html, /<code>shop-api@df12147:src\/shop\/pricing\.py<\/code><span class="lines"> L118-124<\/span>/);
  assert.match(html, /^see \(<span class="src">/);
  assert.match(html, /<\/span>\) here$/);
});

test("evidence after a linked repo name keeps the link and labels the commit and file", () => {
  const html = evidenceHtml('(<a href="#/browse/system/shop-api">shop-api</a>@e7a2b71:Validator.kt:12-30)');
  assert.equal(html, '(<span class="src"><a href="#/browse/system/shop-api">shop-api</a><code>@e7a2b71:Validator.kt</code><span class="lines"> L12-30</span></span>)');
});

test("evidence without lines, a trailing period, a bare repo at a commit, or inside code is left sensible", () => {
  assert.match(evidenceHtml("a-b@88ef790:CsvData.kt."), /<code>a-b@88ef790:CsvData\.kt<\/code><\/span>\.$/);
  assert.equal(evidenceHtml("`web-app@02321e96`"), "`web-app@02321e96`");
  assert.equal(evidenceHtml("<code>a@1234567:b.kt</code>"), "<code>a@1234567:b.kt</code>");
  assert.equal(evidenceHtml("mail me@host now"), "mail me@host now");
});

test("search needs every term, ranks title over key over body, and keeps order on ties", () => {
  const list = [
    entity("gap/a", "Alpha", { fields: [["Gap", "mentions drdb once"]] }),
    entity("system/drdb", "DRDB", { fields: [["Role", "database"]] }),
    entity("flow/f", "Flow", { text: "drdb and billing" }),
    entity("term/t", "Term", { fields: [["Definition", "unrelated"]] }),
  ];
  const keys = (query) => searchEntities(list, query, (e) => e.text).map((e) => e.key);
  assert.deepEqual(keys("drdb"), ["system/drdb", "gap/a", "flow/f"]);
  assert.deepEqual(keys("drdb billing"), ["flow/f"]);
  assert.deepEqual(keys("  "), list.map((e) => e.key));
  assert.deepEqual(keys("nothing"), []);
});

test("markdown sections carry level, anchor with duplicate counts, and own text", () => {
  const sections = sectionsOf("# Title\nintro\n## Steps\none\n```\n## not a heading\n```\n## Steps\ntwo\n### Deep `x`\nend");
  assert.deepEqual(sections.map((s) => [s.level, s.anchor]), [[1, "title"], [2, "steps"], [2, "steps-1"], [3, "deep-x"]]);
  assert.match(sections[1].text, /^one\n```\n## not a heading\n```$/);
  assert.equal(sections[2].text, "two");
  assert.equal(sections[0].text, "intro");
});
