import { test } from "node:test";
import assert from "node:assert/strict";
import { inWindow, previousWindow, resolveSchedule, windowFor } from "../window.mjs";

const NOW = "2026-12-31T15:00:00Z";

test("weekly window id is stable for mid-week now", () => {
  const window = windowFor(NOW, "weekly");
  assert.equal(window.id, "2026-W53");
  assert.equal(window.start, "2026-12-28T00:00:00.000Z");
  const prev = previousWindow(window);
  assert.equal(prev.end, window.start);
  assert.equal(prev.schedule, "weekly");
});

test("daily window and previous day abut", () => {
  const window = windowFor(NOW, "daily");
  assert.equal(window.id, "2026-12-31");
  const prev = previousWindow(window);
  assert.equal(prev.end, window.start);
  assert.equal(prev.schedule, "daily");
});

test("resolveSchedule defaults unknown values to weekly", () => {
  assert.equal(resolveSchedule("daily"), "daily");
  assert.equal(resolveSchedule("WEEKLY"), "weekly");
  assert.equal(resolveSchedule("nope"), "weekly");
  assert.equal(resolveSchedule(null), "weekly");
});

test("inWindow rejects empty and out-of-range stamps", () => {
  const window = windowFor(NOW, "daily");
  assert.equal(inWindow("", window), false);
  assert.equal(inWindow("not-a-date", window), false);
  assert.equal(inWindow("2026-12-31T01:00:00Z", window), true);
  assert.equal(inWindow("2026-12-30T23:00:00Z", window), false);
});

test("windowFor accepts a numeric timestamp", () => {
  const window = windowFor(Date.parse(NOW), "daily");
  assert.equal(window.id, "2026-12-31");
});

test("windowFor accepts a Date instance", () => {
  const window = windowFor(new Date(NOW), "daily");
  assert.equal(window.id, "2026-12-31");
});
