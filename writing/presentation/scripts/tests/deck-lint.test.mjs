import { test } from "node:test";
import assert from "node:assert/strict";
import { lintDeck } from "../deck-lint.mjs";

const NAV = `<div id="notes"></div>
<button aria-label="Previous slide"></button><button aria-label="Next slide"></button><script>
document.addEventListener('keydown', () => {});
document.getElementById('notes'); location.hash; document.documentElement.requestFullscreen(); s.dataset.notes;
</script>`;

const deck = body => `<html><body>${body}${NAV}</body></html>`;
const slide = (inner, notes = "n") => `<section class="slide" data-notes="${notes}">${inner}</section>`;
const rules = html => lintDeck(html).map(f => f.rule);

test("clean deck has no findings", () => {
  assert.deepEqual(lintDeck(deck(slide("<h2>Short headline</h2>"))), []);
});

test("leftover bracket token is flagged", () => {
  assert.deepEqual(rules(deck(slide("<h2>[Title.]</h2>"))), ["placeholder"]);
});

test("numeric footnote brackets are allowed", () => {
  assert.deepEqual(rules(deck(slide("<p>Cited [1]</p>"))), []);
});

test("long headline is flagged", () => {
  const text = "one two three four five six seven eight nine";
  assert.deepEqual(rules(deck(slide(`<h2>${text}</h2>`))), ["headline-long"]);
});

test("small eyebrow does not count toward headline", () => {
  const text = "<small>a b c d e f</small>one two three";
  assert.deepEqual(rules(deck(slide(`<h2>${text}</h2>`))), []);
});

test("missing notes is flagged", () => {
  const html = deck('<section class="slide"><h2>Hi</h2></section>');
  assert.deepEqual(rules(html), ["notes-missing"]);
});

test("table without source is flagged, with source line is not", () => {
  assert.deepEqual(rules(deck(slide("<table></table>"))), ["data-source"]);
  assert.deepEqual(rules(deck(slide('<table></table><p class="src">s</p>'))), []);
});

test("illustrative note counts as a source", () => {
  assert.deepEqual(rules(deck(slide("<table></table>", "Illustrative"))), []);
});

test("missing nav script and ids are flagged", () => {
  const html = `<section class="slide" data-notes="n"><h2>Hi</h2></section><script>document.getElementById('x')</script>`;
  assert.deepEqual(rules(html).sort(), ["id-missing", "nav-buttons-missing", "nav-buttons-missing", "nav-missing", "nav-missing", "nav-missing", "nav-missing"]);
});

test("click listener on document is flagged", () => {
  const html = deck(slide("<h2>Hi</h2>")).replace("</script>", "document.addEventListener('click', () => {});</script>");
  assert.deepEqual(rules(html), ["click-advance"]);
});

test("click listener on a button is allowed", () => {
  const html = deck(slide("<h2>Hi</h2>")).replace("</script>", "next.addEventListener('click', () => {});</script>");
  assert.deepEqual(rules(html), []);
});

test("deck without prev and next buttons is flagged", () => {
  const html = deck(slide("<h2>Hi</h2>")).replace(/<button[^>]*><\/button>/g, "");
  assert.deepEqual(rules(html), ["nav-buttons-missing", "nav-buttons-missing"]);
});

test("deck with no slides is flagged", () => {
  assert.deepEqual(rules("<html></html>"), ["no-slides"]);
});
