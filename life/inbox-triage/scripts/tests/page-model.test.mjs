import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allMarked,
  allSteps,
  buildLanes,
  bulkLinkLabel,
  cardsById,
  countDone,
  coverageSummary,
  emptyState,
  externalTarget,
  fmtDate,
  linkUrl,
  overallText,
  pageDateLine,
  parseState,
  progressPct,
  progressText,
  setDoneFlag,
  shortTitle,
  unflagSteps,
} from "../../assets/page/model.mjs";

const card = (id, steps) => ({ id, groups: [{ steps }] });

test("parseState defaults and hide", () => {
  assert.deepEqual(parseState(""), emptyState());
  assert.deepEqual(parseState("{"), emptyState());
  assert.deepEqual(parseState('{"done":{"a":true},"hide":1}'), { done: { a: true }, hide: true });
});

test("steps and unflag selection", () => {
  const a = card("a", [{ id: "a1" }, { id: "a2", unflag: true }]);
  const b = card("b", [{ id: "b1", unflag: true }]);
  assert.deepEqual(allSteps(a).map((s) => s.id), ["a1", "a2"]);
  assert.deepEqual(unflagSteps([a, b], ["a", "b"]).map((s) => s.id), ["a2", "b1"]);
  assert.deepEqual(unflagSteps([a, b], ["b"]).map((s) => s.id), ["b1"]);
});

test("lanes index and leftover other", () => {
  const cards = [card("a", []), card("b", []), card("c", [])];
  assert.deepEqual(cardsById(cards).b.id, "b");
  assert.deepEqual(
    buildLanes([{ id: "reply", title: "Reply", cardIds: ["a"] }], cards),
    [
      { id: "reply", title: "Reply", cardIds: ["a"] },
      { id: "other", title: "Other", cardIds: ["b", "c"] },
    ],
  );
  assert.deepEqual(buildLanes([{ id: "all", title: "All", cardIds: ["a", "b", "c"] }], cards).length, 1);
});

test("progress and done flags", () => {
  assert.equal(progressPct(1, 4), 25);
  assert.equal(progressPct(0, 0), 0);
  assert.equal(progressText(1, 4), "1 of 4 steps");
  assert.equal(overallText(1, 4), "1 of 4 steps done");
  const steps = [{ id: "a" }, { id: "b" }];
  assert.equal(countDone({ a: true }, steps), 1);
  assert.equal(allMarked({ a: true, b: true }, steps), true);
  assert.equal(allMarked({ a: true }, steps), false);
  assert.deepEqual(setDoneFlag({ a: true }, { id: "b", on: true }), { a: true, b: true });
  assert.deepEqual(setDoneFlag({ a: true, b: true }, { id: "b", on: false }), { a: true });
});

test("links labels and dates", () => {
  const c = { webLink: "https://mail.example.com/x", sender: "Sam", title: "Please review the draft document soon" };
  assert.equal(linkUrl({ ref: "webLink" }, c), c.webLink);
  assert.equal(linkUrl({ url: "https://example.com" }, c), "https://example.com");
  assert.deepEqual(externalTarget("mailto:desk"), {});
  assert.deepEqual(externalTarget("https://example.com/item"), { target: "_blank", rel: "noopener noreferrer" });
  assert.equal(shortTitle("abcdefghij", 5), "abcde...");
  assert.equal(shortTitle("abc", 5), "abc");
  assert.equal(bulkLinkLabel(c), "Sam: Please review the draft document...");
  assert.equal(fmtDate("2030-01-15"), "Jan 15, 2030");
  assert.equal(coverageSummary("Coverage", "2030-01-15"), "Coverage (as of Jan 15, 2030)");
  assert.match(pageDateLine("2030-01-15", "3 open"), /January 15, 2030 · 3 open/);
});
