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
  unflagSteps
} from "../model.mjs";
import { loadExampleData } from "./load-example.mjs";

const card = (id, steps) => ({ id, groups: [{ steps }] });
const multiGroup = (id, groups) => ({ id, groups });

test("parseState empty missing and invalid", () => {
  assert.deepEqual(parseState(""), emptyState());
  assert.deepEqual(parseState(null), emptyState());
  assert.deepEqual(parseState("{"), emptyState());
  assert.deepEqual(parseState("[]"), { done: {}, hide: false });
});

test("parseState done map and hide coercion", () => {
  assert.deepEqual(parseState('{"done":{"a1":true},"hide":1}'), { done: { a1: true }, hide: true });
  assert.deepEqual(parseState('{"done":{},"hide":false}'), { done: {}, hide: false });
  assert.deepEqual(parseState("{}"), emptyState());
});

test("allSteps flattens every group in order", () => {
  const c = multiGroup("x", [
    { title: "A", steps: [{ id: "a1" }, { id: "a2" }] },
    { steps: [{ id: "b1", optional: true, note: "n", unflag: true }] },
  ]);
  assert.deepEqual(allSteps(c).map((s) => s.id), ["a1", "a2", "b1"]);
  assert.equal(allSteps(c)[2].optional, true);
  assert.equal(allSteps(c)[2].note, "n");
});

test("unflagSteps only unflag steps on selected cards", () => {
  const a = card("a", [{ id: "a1" }, { id: "a2", unflag: true }]);
  const b = card("b", [{ id: "b1", unflag: true }, { id: "b2" }]);
  const c = card("c", [{ id: "c1", unflag: true }]);
  assert.deepEqual(unflagSteps([a, b, c], ["a", "b"]).map((s) => s.id), ["a2", "b1"]);
  assert.deepEqual(unflagSteps([a, b, c], ["c"]).map((s) => s.id), ["c1"]);
  assert.deepEqual(unflagSteps([a, b, c], []), []);
  assert.deepEqual(unflagSteps([a, b, c], ["missing"]), []);
});

test("cardsById indexes every card", () => {
  const cards = [card("a", []), card("b", [])];
  assert.equal(cardsById(cards).a.id, "a");
  assert.equal(cardsById(cards).b.id, "b");
  assert.equal(cardsById(cards).z, undefined);
});

test("buildLanes keeps named lanes and appends Other for leftovers", () => {
  const cards = [card("a", []), card("b", []), card("c", [])];
  assert.deepEqual(
    buildLanes([{ id: "reply", title: "Reply", cardIds: ["a"] }], cards),
    [
      { id: "reply", title: "Reply", cardIds: ["a"] },
      { id: "other", title: "Other", cardIds: ["b", "c"] },
    ],
  );
});

test("buildLanes no Other when every card is placed", () => {
  const cards = [card("a", []), card("b", [])];
  const lanes = [{ id: "all", title: "All", cardIds: ["a", "b"] }];
  assert.deepEqual(buildLanes(lanes, cards), lanes);
});

test("buildLanes empty lanes and missing lanes array", () => {
  const cards = [card("a", [])];
  assert.deepEqual(buildLanes([], cards), [{ id: "other", title: "Other", cardIds: ["a"] }]);
  assert.deepEqual(buildLanes(undefined, cards), [{ id: "other", title: "Other", cardIds: ["a"] }]);
  assert.deepEqual(buildLanes([{ id: "empty", title: "Empty", cardIds: [] }], []), [
    { id: "empty", title: "Empty", cardIds: [] },
  ]);
});

test("progress counts and labels", () => {
  assert.equal(progressPct(0, 0), 0);
  assert.equal(progressPct(1, 4), 25);
  assert.equal(progressPct(2, 3), 67);
  assert.equal(progressPct(4, 4), 100);
  assert.equal(progressText(1, 4), "1 of 4 steps");
  assert.equal(overallText(1, 4), "1 of 4 steps done");
});

test("done flags toggle and count", () => {
  const steps = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(countDone({}, steps), 0);
  assert.equal(countDone({ a: true, c: true }, steps), 2);
  assert.equal(allMarked({}, steps), false);
  assert.equal(allMarked({ a: true, b: true }, steps), false);
  assert.equal(allMarked({ a: true, b: true, c: true }, steps), true);
  assert.equal(allMarked({}, []), false);
  assert.deepEqual(setDoneFlag({ a: true }, { id: "b", on: true }), { a: true, b: true });
  assert.deepEqual(setDoneFlag({ a: true, b: true }, { id: "b", on: false }), { a: true });
});

test("linkUrl resolves webLink ref and plain url", () => {
  const c = { webLink: "https://mail.example.com/item/a" };
  assert.equal(linkUrl({ ref: "webLink", label: "Open" }, c), c.webLink);
  assert.equal(linkUrl({ url: "https://training.example.com/m3", label: "Portal" }, c), "https://training.example.com/m3");
});

test("externalTarget skips mailto and marks http(s)", () => {
  assert.deepEqual(externalTarget("mailto:desk"), {});
  assert.deepEqual(externalTarget("https://mail.example.com/item/a"), {
    target: "_blank",
    rel: "noopener noreferrer",
  });
  assert.deepEqual(externalTarget("http://training.example.com/m3"), {
    target: "_blank",
    rel: "noopener noreferrer",
  });
});

test("bulk title truncation at thirty-two chars", () => {
  assert.equal(shortTitle("abcdefghij", 5), "abcde...");
  assert.equal(shortTitle("abc", 5), "abc");
  assert.equal(shortTitle("x".repeat(32), 32), "x".repeat(32));
  assert.equal(shortTitle("x".repeat(33), 32), "x".repeat(32) + "...");
  assert.equal(
    bulkLinkLabel({ sender: "Sam Example", title: "Please review the draft document soon" }),
    "Sam Example: Please review the draft document...",
  );
});

test("date labels for page chrome and coverage", () => {
  assert.equal(fmtDate("2030-01-15"), "Jan 15, 2030");
  assert.equal(fmtDate("2029-12-01"), "Dec 1, 2029");
  assert.equal(coverageSummary("Coverage", "2030-01-15"), "Coverage (as of Jan 15, 2030)");
  assert.match(pageDateLine("2030-01-15", "3 open of 4 flagged messages"), /January 15, 2030 · 3 open of 4 flagged messages/);
});

const D = loadExampleData();


test("example page chrome strings", () => {
  assert.equal(D.title, "Inbox triage");
  assert.equal(pageDateLine(D.date, D.subtitle), "Tuesday, January 15, 2030 · 3 open of 4 flagged messages");
  assert.equal(coverageSummary(D.coverage.title, D.coverage.asOf), "Coverage (as of Jan 15, 2030)");
});

test("example lanes match schema names and place every card", () => {
  assert.deepEqual(D.lanes.map((l) => l.title), [
    "Overdue",
    "Reply or decide",
    "Checklists",
    "Quick unflags",
  ]);
  const lanes = buildLanes(D.lanes, D.cards);
  assert.equal(lanes.length, 4);
  assert.ok(!lanes.some((l) => l.id === "other"));
  const placed = lanes.flatMap((l) => l.cardIds);
  assert.deepEqual(placed.sort(), D.cards.map((c) => c.id).sort());
});

test("example suggested order and bulk targets resolve", () => {
  const byId = cardsById(D.cards);
  for (const item of D.suggestedOrder) {
    if (item.target === "bulk") assert.equal(D.bulk.id, "bulk");
    else assert.ok(byId[item.target], item.target);
  }
  assert.deepEqual(D.bulk.cardIds, ["card-c", "card-d"]);
});

test("example step inventory and unflag bulk set", () => {
  const total = D.cards.reduce((n, c) => n + allSteps(c).length, 0);
  assert.equal(total, 7);
  assert.equal(progressPct(0, total), 0);
  assert.equal(progressPct(total, total), 100);
  assert.deepEqual(unflagSteps(D.cards, D.bulk.cardIds).map((s) => s.id), ["c1", "d1"]);
  assert.equal(countDone({}, unflagSteps(D.cards, D.bulk.cardIds)), 0);
});

test("example links resolve webLink refs and direct urls", () => {
  const byId = cardsById(D.cards);
  const openOriginal = allSteps(byId["card-a"]).find((s) => s.id === "a3").links[0];
  assert.equal(linkUrl(openOriginal, byId["card-a"]), byId["card-a"].webLink);
  const draft = allSteps(byId["card-a"]).find((s) => s.id === "a1").links[0];
  assert.equal(linkUrl(draft, byId["card-a"]), "https://mail.example.com/draft/a");
  const portal = allSteps(byId["card-b"]).find((s) => s.id === "b1").links[0];
  assert.equal(linkUrl(portal, byId["card-b"]), "https://training.example.com/m3");
});

test("example cards carry schema fields used by the page", () => {
  for (const c of D.cards) {
    assert.ok(c.id && c.title && c.sender && c.received && c.estimate && c.webLink);
    assert.ok(c.status?.key && c.status?.label);
    assert.ok(c.verdict && Array.isArray(c.evidence));
    assert.ok(c.what && c.done && c.left);
    assert.ok(Array.isArray(c.groups) && c.groups.length > 0);
    assert.ok(["overdue", "reply", "checklist", "fyi", "stale"].includes(c.status.key));
  }
  assert.ok(D.cards[0].tags?.includes("decision"));
  assert.ok(D.cards[0].due);
  assert.equal(D.cards[3].due, undefined);
  assert.ok(D.cards[0].sections?.[0].blocks[0].items[0].copy);
});

test("example bulk labels match truncation rule", () => {
  const byId = cardsById(D.cards);
  assert.equal(bulkLinkLabel(byId["card-c"]), "Sam Example: Please review the draft doc");
  assert.equal(bulkLinkLabel(byId["card-d"]), "Code Forge Bot: Fix merged: login redirect");
});

test("example coverage windows and facts stay present", () => {
  assert.equal(D.coverage.windows.length, 2);
  assert.equal(D.coverage.facts.length, 2);
  assert.ok(D.coverage.facts.some((f) => f.startsWith("Flag status")));
  assert.ok(D.reminder.includes("never sent"));
});
