import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkSite, layerByFirstSegment } from "../site-check.mjs";

function site(pages) {
  const root = mkdtempSync(join(tmpdir(), "knowledge-site-"));
  for (const [path, html] of Object.entries(pages)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), "<main>" + html + "</main>");
  }
  return root;
}

const layerOf = layerByFirstSegment(["systems", "flows"]);

test("clean pages with back-links pass", () => {
  const root = site({
    "systems/billing.html": '<h1 id="top">Billing</h1><a href="../flows/checkout.html">checkout</a>',
    "flows/checkout.html": '<a href="../systems/billing.html#top">billing</a>',
  });
  const r = checkSite(root, { layerOf });
  assert.deepEqual([r.broken, r.missingBack, r.crossLinks], [[], [], 2]);
});

test("a link without a back-link across layers is reported", () => {
  const root = site({ "systems/billing.html": '<a href="../flows/checkout.html">c</a>', "flows/checkout.html": "<p>none</p>" });
  assert.deepEqual(checkSite(root, { layerOf }).missingBack, [{ from: "systems/billing.html", to: "flows/checkout.html" }]);
});

test("missing file and missing anchor are broken, external links are skipped", () => {
  const root = site({ "flows/a.html": '<a href="gone.html">x</a><a href="b.html#nope">y</a><a href="https://example.com/z">z</a>', "flows/b.html": '<p id="yes">b</p>' });
  const reasons = checkSite(root).broken.map((b) => b.reason).sort();
  assert.deepEqual(reasons, ["missing anchor", "missing file"]);
});

test("without layers no back-link is required", () => {
  const root = site({ "systems/billing.html": '<a href="../flows/checkout.html">c</a>', "flows/checkout.html": "<p>none</p>" });
  assert.deepEqual(checkSite(root).missingBack, []);
});
