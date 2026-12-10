import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { visibleCalendar } from "../../calendar-days.mjs";

const CAL = {
  days: [
    { date: "12/10", events: [{ title: "Team standup", time: "8:00 AM" }] },
    { date: "12/12", events: [{ title: "Alex birthday", allday: true }] },
  ],
};

describe("visibleCalendar", () => {
  test("fills seven month-day slots", () => {
    const view = visibleCalendar({ date: "2026-12-10", calendar: CAL, hide: { hide_title_patterns: [] } });
    assert.equal(view.days.length, 7);
    assert.deepEqual(view.days.map((d) => d.date), ["12/10", "12/11", "12/12", "12/13", "12/14", "12/15", "12/16"]);
    assert.equal(view.today[0].title, "Team standup");
    assert.equal(view.days[2].events[0].title, "Alex birthday");
    assert.equal(view.days[1].events.length, 0);
  });

  test("missing calendar notes unavailable", () => {
    const view = visibleCalendar({ date: "2026-12-10", calendar: { days: [], missing: true }, hide: { hide_title_patterns: [] } });
    assert.equal(view.calendarMissing, true);
  });
});
