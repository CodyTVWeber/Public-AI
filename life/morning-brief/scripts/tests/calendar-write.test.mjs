import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseIcs } from "../../calendar-write.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "../../calendar-write.mjs");
const SAMPLE = join(HERE, "../../fixtures/sample.ics");

function run(ics, out) {
  return spawnSync(process.execPath, [SCRIPT, "--ics", ics, "--out", out], { encoding: "utf8" });
}

function byTitle(doc) {
  const events = doc.days.flatMap((d) => d.events.map((e) => ({ date: d.date, ...e })));
  return Object.fromEntries(events.map((e) => [e.title, e]));
}

describe("parseIcs", () => {
  test("unfolds a folded SUMMARY", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "DTSTART:20261209T200000Z",
      "SUMMARY:Folded garden",
      "  planning note",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const doc = parseIcs(ics);
    assert.equal(byTitle(doc)["Folded garden planning note"].title, "Folded garden planning note");
  });

  test("skips empty SUMMARY", () => {
    const ics = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261209T150000Z\nSUMMARY:\nEND:VEVENT\nEND:VCALENDAR\n";
    assert.equal(parseIcs(ics).days.length, 0);
  });

  test("date keys are M/D", () => {
    const ics = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261209T150000Z\nSUMMARY:One-off planning\nEND:VEVENT\nEND:VCALENDAR\n";
    assert.equal(parseIcs(ics).days[0].date, "12/9");
  });
});

describe("calendar-write CLI", () => {
  test("sample.ics marks RRULE and RECURRENCE-ID recurring", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const out = join(dir, "calendar.json");
    try {
      const r = run(SAMPLE, out);
      assert.equal(r.status, 0, r.stderr);
      const doc = JSON.parse(readFileSync(out, "utf8"));
      const events = byTitle(doc);
      assert.equal(events["Team standup"].recurring, true);
      assert.equal(events["Weekly review"].recurring, true);
      assert.equal("recurring" in events["One-off planning"], false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("usage without flags is 2", () => {
    const r = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" });
    assert.equal(r.status, 2);
  });
});
