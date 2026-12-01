import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lintAgenda } from "../agenda-lint.mjs";

const TEMPLATE = readFileSync(new URL("../../template.html", import.meta.url), "utf8");
const filled = TEMPLATE.replace(/\[[^\]\d\[][^\]\[]*\]/g, "Text");
const rules = html => lintAgenda(html).map(f => f.rule);
const swap = (html, [from, to]) => {
  assert.ok(html.includes(from), `fixture lacks ${from}`);
  return html.replace(from, to);
};

test("template has only placeholder findings", () => {
  assert.deepEqual([...new Set(rules(TEMPLATE))], ["placeholder"]);
});

test("filled template is clean", () => {
  assert.deepEqual(lintAgenda(filled), []);
});

test("gap between timeboxes is flagged", () => {
  assert.deepEqual(rules(swap(filled, ["10:05&ndash;10:25", "10:06&ndash;10:25"])), ["timebox-gap"]);
});

test("timeboxes that stop short of the meeting end are flagged", () => {
  assert.deepEqual(rules(swap(filled, ["10:57&ndash;11:00", "10:57&ndash;10:59"])), ["timebox-total"]);
});

test("agenda link without a section is flagged", () => {
  assert.deepEqual(rules(swap(filled, ['<a href="#rollout">4. Decision', '<a href="#nowhere">4. Decision'])), ["agenda-link"]);
});

test("nav link without a section is flagged", () => {
  assert.deepEqual(rules(swap(filled, ['<a href="#next">6 Next steps', '<a href="#nowhere">6 Next steps'])), ["nav-link"]);
});

test("pin without a matching card is flagged", () => {
  assert.deepEqual(rules(swap(filled, ['<a href="#q3"><circle', '<a href="#q9"><circle'])), ["pin-card"]);
});

test("card numbering must run 1..n", () => {
  assert.deepEqual(rules(swap(filled, ['<span class="num">2</span>', '<span class="num">5</span>'])), ["card-number"]);
});

test("card without a why line is flagged", () => {
  const html = filled.replace(/<p class="why"><b>Why:<\/b> Text<\/p>/, "");
  assert.deepEqual(rules(html), ["card-why"]);
});

test("chip must read Open or Answered", () => {
  assert.deepEqual(rules(swap(filled, ['<span class="chip">Open</span>', '<span class="chip">Maybe</span>'])), ["card-chip"]);
});

test("missing open discussion section is flagged", () => {
  const html = swap(filled, ['<section id="discussion"', '<section id="talk"']);
  assert.deepEqual(rules(html).sort(), ["agenda-link", "discussion-missing", "nav-link"]);
});

test("footer must say AI", () => {
  assert.deepEqual(rules(swap(filled, ["Prepared by an AI assistant", "Prepared by hand"])), ["footer-ai"]);
});

test("external asset is flagged", () => {
  const html = swap(filled, ["</head>", '<link rel="stylesheet" href="https://cdn.example.test/a.css"></head>']);
  assert.deepEqual(rules(html), ["external-asset"]);
});

test("print stylesheet is flagged", () => {
  assert.deepEqual(rules(swap(filled, ["</style>", "@media print{nav{display:none}}</style>"])), ["print-css"]);
});

test("svg namespace url is not an external asset", () => {
  assert.ok(filled.includes("http://www.w3.org/2000/svg"));
  assert.ok(!rules(filled).includes("external-asset"));
});
