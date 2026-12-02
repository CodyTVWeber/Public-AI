import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { critiqueDeck } from "../deck-critic.mjs";

const slide = (inner, { cls = "", notes = "n", attrs = "" } = {}) =>
  `<section class="slide ${cls}" data-notes="${notes}" ${attrs}>${inner}</section>`;
const deck = (...slides) => `<html><body>${slides.join("")}</body></html>`;
const rules = (html, options) => critiqueDeck(html, options).map(f => f.rule);
const track = (cls, labels) =>
  `<div class="track ${cls}">${labels.map(l => `<div class="stop"><i>1</i><span>${l}</span></div>`).join("")}</div>`;
const flow = labels => `<div class="loop">${labels.map(l => `<div class="box">${l}</div>`).join("<span class=\"arrow\"></span>")}</div>`;
const STATIONS = ["Align", "Plan", "Implement", "Review", "Verify"];

test("clean deck has no findings", () => {
  assert.deepEqual(rules(deck(slide("<h2>One idea</h2><p>Plain text.</p>"))), []);
});

test("divider restating the previous timeline is a duplicate", () => {
  const goal = slide(`<h2>Goal: idea to PR</h2>${track("goal", STATIONS)}`);
  const divider = slide(`<h2>Seven stations, one factory</h2>${track("goal", STATIONS)}`, { cls: "section" });
  const found = critiqueDeck(deck(goal, divider));
  assert.deepEqual(found.map(f => [f.slide, f.rule]), [[2, "duplicate-slide"], [2, "section-thin"]]);
  assert.match(found[0].text, /same as slide 1/);
});

test("today and goal timeline pair is not a duplicate", () => {
  const html = deck(slide(track("today", STATIONS)), slide(track("goal", STATIONS)));
  assert.deepEqual(rules(html), []);
});

test("copied prose is a duplicate, distinct prose is not", () => {
  const prose = "<p>Scripts decide every check they implement and the agent judges only remaining gaps between them</p>";
  assert.deepEqual(rules(deck(slide(prose), slide(prose))), ["duplicate-slide"]);
  const other = "<p>Workers edit files, run tests, commit changes, and keep one pull request open for review</p>";
  assert.deepEqual(rules(deck(slide(prose), slide(other))), []);
});

test("copied notes are a duplicate", () => {
  const notes = "Source README states the install paths for npm repos and for machines without npm and then says the idea";
  assert.deepEqual(rules(deck(slide("<h2>A</h2>", { notes }), slide("<h2>B</h2>", { notes }))), ["duplicate-slide"]);
});

test("headline joining two steps is multi-step", () => {
  for (const headline of ["Align to Plan: agree, then write", "Verify, Watch, Monitor: proof after code", "Build → ship", "Plan & build"]) {
    assert.deepEqual(rules(deck(slide(`<h2>${headline}</h2>`))), ["multi-step"], headline);
  }
});

test("step range label is multi-step", () => {
  assert.deepEqual(rules(deck(slide("<h2><small>Stations 1-2</small>Agree the work</h2>"))), ["multi-step"]);
});

test("single-idea headlines pass", () => {
  for (const headline of ["Review reads, never writes", "Today: ad hoc. Goal: one line.", "Ad hoc agents skip, sprawl, and guess"]) {
    assert.deepEqual(rules(deck(slide(`<h2>${headline}</h2>`))), [], headline);
  }
});

test("cycle claim with cards only is flagged as no diagram", () => {
  const html = deck(slide('<h2>Review</h2><div class="grid"><div class="card"><p>Review catches issues and fixes them</p></div></div>'));
  assert.deepEqual(rules(html), ["cycle-not-drawn"]);
});

test("cycle claim with a one-way strip is flagged, with a cycle diagram is not", () => {
  const claim = "<h2>Review loop</h2><p>Failures go back to Implement.</p>";
  assert.deepEqual(rules(deck(slide(claim + flow(["Edit", "Check"])))), ["cycle-not-drawn"]);
  assert.deepEqual(rules(deck(slide(`${claim}<div class="cycle">${flow(["Edit", "Check"])}</div>`))), []);
});

test("flow words with no diagram are flagged, with a track are not", () => {
  assert.deepEqual(rules(deck(slide("<h2>One pipeline</h2><p>Idea to PR</p>"))), ["process-no-diagram"]);
  assert.deepEqual(rules(deck(slide(`<h2>One pipeline</h2>${track("goal", STATIONS)}`))), []);
});

test("diagram labels do not count as prose claims", () => {
  assert.deepEqual(rules(deck(slide(`<h2>Today</h2>${track("today", ["Idea", "Fix", "PR"])}`))), []);
});

test("proof slide of rules versus scripts is not outcome evidence", () => {
  const table = "<table><tr><th>Rule</th><th>Script</th></tr><tr><td>No comments</td><td>check.sh</td></tr></table>";
  const found = critiqueDeck(deck(slide(`<h2><small>Proof</small>Rules need scripts</h2>${table}`, { cls: "dark" })));
  assert.deepEqual(found.map(f => f.rule), ["proof-not-outcome"]);
});

test("proof with counts, denominator, and window passes", () => {
  const table = "<table><tr><th>Check</th><th>Passed</th><th>Runs</th></tr><tr><td>Lint</td><td>41</td><td>50</td></tr></table>";
  const html = deck(slide(`<h2><small>Proof · 90 days</small>Lint passes</h2>${table}<p class="src">CI · 90 days</p>`, { cls: "dark" }));
  assert.deepEqual(rules(html), []);
});

test("proof with a bare number and no window is flagged", () => {
  const html = deck(slide('<h2><small>Proof</small>It works</h2><div class="datum"><b>41</b></div>', { cls: "dark" }));
  assert.deepEqual(rules(html), ["proof-no-window"]);
});

test("datum number counts as outcome", () => {
  const html = deck(slide('<h2><small>Proof · last 30 days</small>It works</h2><div class="datum"><b>41 of 50</b></div>', { cls: "dark" }));
  assert.deepEqual(rules(html), []);
});

test("section divider with fewer than two detail slides is thin", () => {
  const divider = slide("<h2>Part</h2>", { cls: "section" });
  assert.deepEqual(rules(deck(divider, slide("<h2>One</h2>"))), ["section-thin"]);
  assert.deepEqual(rules(deck(divider, slide("<h2>One</h2>"), slide("<h2>Two</h2>"))), []);
});

test("divider closed by a hero counts its detail slides", () => {
  const hero = slide("<h2>Ask</h2>", { cls: "hero" });
  assert.deepEqual(rules(deck(slide("<h2>Part</h2>", { cls: "section" }), slide("<h2>One</h2>"), hero)), ["section-thin"]);
});

test("story order flags a deck with no proof or solution", () => {
  const body = [1, 2, 3, 4, 5, 6].map(n => slide(`<h2>Topic ${n}</h2>`));
  const found = critiqueDeck(deck(...body)).map(f => f.text);
  assert.deepEqual(found, ["slide 1 is not a hero", "no dark proof slide among slides 2-4", "no today-vs-goal slide after the proof", "last slide is not a hero ask"]);
});

test("story order passes the skeleton", () => {
  const proof = slide('<h2><small>Proof · 30 days</small>Ship rate</h2><div class="datum"><b>41 of 50</b></div>', { cls: "dark" });
  const solution = slide('<div class="compare"><div class="card">a</div><div class="card">b</div></div>');
  const hero = slide("<h2>Ask</h2>", { cls: "hero" });
  const html = deck(hero, slide("<h2>Problem</h2>"), proof, solution, slide("<h2>Detail</h2>"), hero);
  assert.deepEqual(rules(html), []);
});

test("maintainer-perspective terms are flagged, and terms are configurable", () => {
  const html = deck(slide("<h2>Public repo, privacy backstop on every commit</h2>"));
  assert.deepEqual(rules(html), ["maintainer-view"]);
  assert.deepEqual(rules(html, { terms: ["roadmap"] }), []);
  assert.deepEqual(rules(deck(slide("<h2>Our roadmap</h2>")), { terms: ["roadmap"] }), ["maintainer-view"]);
});

test("data-critic-ok silences one rule on that slide only", () => {
  const html = deck(slide("<h2>Build → ship</h2>", { attrs: 'data-critic-ok="multi-step"' }), slide("<h2>Build → ship</h2>"));
  assert.deepEqual(critiqueDeck(html).map(f => f.slide), [2]);
});

test("the shipped template sample has no critic findings", () => {
  const template = readFileSync(new URL("../../template.html", import.meta.url), "utf8");
  assert.deepEqual(critiqueDeck(template), []);
});
