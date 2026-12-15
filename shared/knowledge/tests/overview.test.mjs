import assert from "node:assert/strict";
import test from "node:test";
import { badge, emptyState, entryCards, matrixTable, statTiles } from "../overview.mjs";
import { DARK_CSS, THEME_CSS, TOKENS_CSS } from "../theme.mjs";

test("stat tiles link only the tiles that carry an href", () => {
  const html = statTiles([{ value: 3, label: "Flows", href: "flows.html" }, { value: 0, label: "Open" }]);
  assert.match(html, /<a class="stat" href="flows.html"><b>3<\/b><span>Flows<\/span><\/a>/);
  assert.match(html, /<div class="stat"><b>0<\/b>/);
});

test("entry cards escape text and keep the link", () => {
  const html = entryCards([{ kicker: "Doc", title: "A <b>", excerpt: "x", href: "a.html", cta: "Read" }]);
  assert.match(html, /href="a.html"/);
  assert.match(html, /A &lt;b&gt;/);
  assert.match(html, /Read &rarr;/);
});

test("matrix cells hold one chip per item and zero cells stay empty", () => {
  const html = matrixTable({
    title: "Gaps by flow",
    corner: "Flow",
    cols: [{ label: "Open", tone: "bad" }, { label: "Clarified", href: "c.html" }],
    rows: [{ label: "F1", href: "f1.html", cells: [[{ label: "G1", href: "g1.html" }, { label: "G2", href: "g2.html" }], []] }],
    totals: true,
  });
  assert.equal((html.match(/class="chip"/g) ?? []).length, 2);
  assert.match(html, /<td class="hit bad" data-count="2">/);
  assert.match(html, /<td class="zero" data-count="0">/);
  assert.match(html, /<td class="total">2<\/td>/);
  assert.match(html, /<a href="f1.html">F1<\/a>/);
});

test("badge and empty state escape their text", () => {
  assert.match(badge("<x>", "ok"), /class="badge ok">&lt;x&gt;</);
  assert.match(emptyState("none & nothing"), /none &amp; nothing/);
});

test("theme css carries tokens, dark mode, and print rules once", () => {
  assert.ok(THEME_CSS.includes(TOKENS_CSS));
  assert.ok(THEME_CSS.includes(DARK_CSS));
  assert.equal(THEME_CSS.split("@media print").length, 2);
});
