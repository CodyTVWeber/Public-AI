import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hideRecurring, loadHideConfig } from "../../hide-recurring.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(HERE, "../../fixtures/hide-recurring.json");

const standup = (extra) => ({ title: "Team standup", time: "15:00", place: "", allday: false, canceled: false, ...extra });

describe("loadHideConfig", () => {
  test("missing file → empty patterns", () => {
    assert.deepEqual(loadHideConfig("/no/such/hide.json"), { hide_title_patterns: [] });
  });

  test("fixture lists standup and focus-block only", () => {
    assert.deepEqual(JSON.parse(readFileSync(FIXTURE, "utf8")), { hide_title_patterns: ["standup", "focus-block"] });
  });
});

describe("hideRecurring", () => {
  test("empty config hides nothing", () => {
    const events = [standup({ recurring: true })];
    assert.deepEqual(hideRecurring(events, { hide_title_patterns: [] }), events);
    assert.deepEqual(hideRecurring(events, null), events);
  });

  test("recurring Team standup hides", () => {
    const kept = hideRecurring([standup({ recurring: true })], loadHideConfig(FIXTURE));
    assert.equal(kept.length, 0);
  });

  test("recurring:false Team standup stays", () => {
    const event = standup({ recurring: false });
    assert.deepEqual(hideRecurring([event], loadHideConfig(FIXTURE)), [event]);
  });

  test("all-day Team standup stays", () => {
    const event = standup({ allday: true, time: "", recurring: true });
    assert.deepEqual(hideRecurring([event], loadHideConfig(FIXTURE)), [event]);
  });

  test("Homework standup prep does not match standup", () => {
    const event = { title: "Homework standup prep", time: "16:00", place: "", allday: false, canceled: false, recurring: true };
    assert.deepEqual(hideRecurring([event], loadHideConfig(FIXTURE)), [event]);
  });

  test("pattern STANDUP hides timed recurring Team standup", () => {
    const kept = hideRecurring([standup({ recurring: true })], { hide_title_patterns: ["STANDUP"] });
    assert.equal(kept.length, 0);
  });

  test("omitted recurring is a hide candidate", () => {
    const kept = hideRecurring([standup({})], loadHideConfig(FIXTURE));
    assert.equal(kept.length, 0);
  });
});
