import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "../../calendar-write.mjs");
const SAMPLE = join(HERE, "../../fixtures/sample.ics");

function run(ics, out) {
  return spawnSync(process.execPath, [SCRIPT, "--ics", ics, "--out", out], { encoding: "utf8" });
}

function writeIcs(dir, body) {
  const path = join(dir, "in.ics");
  writeFileSync(path, body);
  return path;
}

function byTitle(doc) {
  const events = doc.days.flatMap((d) => d.events.map((e) => ({ date: d.date, ...e })));
  return Object.fromEntries(events.map((e) => [e.title, e]));
}

describe("calendar-write CLI", () => {
  test("unfolds a folded SUMMARY", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const ics = writeIcs(dir, [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "DTSTART:20261209T200000Z",
      "SUMMARY:Folded garden",
      "  planning note",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n"));
    const out = join(dir, "calendar.json");
    try {
      const r = run(ics, out);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(byTitle(JSON.parse(readFileSync(out, "utf8")))["Folded garden planning note"].title, "Folded garden planning note");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("skips empty SUMMARY", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const ics = writeIcs(dir, "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261209T150000Z\nSUMMARY:\nEND:VEVENT\nEND:VCALENDAR\n");
    const out = join(dir, "calendar.json");
    try {
      const r = run(ics, out);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(JSON.parse(readFileSync(out, "utf8")).days.length, 0);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("date keys are M/D", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const ics = writeIcs(dir, "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261209T150000Z\nSUMMARY:One-off planning\nEND:VEVENT\nEND:VCALENDAR\n");
    const out = join(dir, "calendar.json");
    try {
      const r = run(ics, out);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(JSON.parse(readFileSync(out, "utf8")).days[0].date, "12/9");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("sample.ics whole events and cancelled", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const out = join(dir, "calendar.json");
    try {
      const r = run(SAMPLE, out);
      assert.equal(r.status, 0, r.stderr);
      const events = byTitle(JSON.parse(readFileSync(out, "utf8")));
      assert.deepEqual(events["Team standup"], {
        date: "12/9",
        title: "Team standup",
        time: "15:00",
        place: "Room A",
        allday: false,
        canceled: false,
        recurring: true,
      });
      assert.deepEqual(events["Weekly review"], {
        date: "12/10",
        title: "Weekly review",
        time: "",
        place: "",
        allday: true,
        canceled: false,
        recurring: true,
      });
      assert.deepEqual(events["One-off planning"], {
        date: "12/9",
        title: "One-off planning",
        time: "18:00",
        place: "Desk",
        allday: false,
        canceled: false,
      });
      assert.equal("recurring" in events["One-off planning"], false);
      assert.equal(events["Canceled garden"].canceled, true);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("cannot read --ics exits 1 without ICS body", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const out = join(dir, "calendar.json");
    try {
      const r = run(join(dir, "missing.ics"), out);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /^calendar-write: cannot read --ics\n/);
      assert.equal(r.stderr.includes("BEGIN:VEVENT"), false);
      assert.equal((r.stderr + r.stdout).includes("Error"), false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("cannot write --out exits 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "cw-"));
    const blocked = join(dir, "nope");
    mkdirSync(blocked);
    try {
      const r = run(SAMPLE, blocked);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /^calendar-write: cannot write --out\n/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("usage without flags is 2", () => {
    const r = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" });
    assert.equal(r.status, 2);
  });
});
