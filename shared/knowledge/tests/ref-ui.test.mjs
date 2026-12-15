import assert from "node:assert/strict";
import test from "node:test";
import { REF_CSS, pills, refBrowser, refCard, refHead, refLocation, snippet, statusBadge } from "../ref-ui.mjs";

const card = (id, status) => refCard({
  anchor: id,
  cls: "refstate-" + status.toLowerCase(),
  data: { status: status.toLowerCase(), group: "flow" },
  search: id + " checkout",
  href: "flow/" + id + ".html",
  id,
  label: "Checkout",
  badges: statusBadge(status),
  text: "Customer pays",
  rows: [["Systems", '<a href="system/billing.html">billing</a>']],
});

test("browser renders filter pills, search box, and every card", () => {
  const html = refBrowser({
    title: "Flow Browser",
    intro: "All flows",
    placeholder: "Search",
    groups: [pills("status", [["ok", "OK"], ["dangling", "DANGLING"]], "All statuses")],
    cards: [card("f1", "OK"), card("f2", "DANGLING")],
  });
  for (const part of ["<h1>Flow Browser</h1>", 'id="bq"', 'data-filter="dangling"', 'id="f1"', 'id="f2"', "Showing", "<script>"]) assert.ok(html.includes(part), part);
});

test("card carries escaped data attributes and a lowercase search text", () => {
  const html = card("F<1>", "OK");
  assert.ok(html.includes('data-text="f&lt;1&gt; checkout"'));
  assert.ok(html.includes('data-status="ok"'));
});

test("head, location, and snippet escape input and mark the id", () => {
  assert.match(refHead({ kind: "System", id: "billing", badges: statusBadge("OK") }), /<h1>System · <code>billing<\/code><\/h1>/);
  assert.match(refLocation({ href: "", title: "a.md", where: "top", text: "see billing now", id: "billing" }), /class="dangling".*<mark>billing<\/mark>/s);
  assert.equal(snippet("<b>x</b> billing", "billing"), "&lt;b&gt;x&lt;/b&gt; <mark>billing</mark>");
  assert.ok(REF_CSS.includes(".refstate-DANGLING"));
});
