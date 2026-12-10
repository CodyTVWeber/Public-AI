import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderBrief } from "../../render.mjs";

function pageCount(data) {
  return (String(data).match(/\/Type\s*\/Page(?![\w])/g) || []).length;
}

function sheet(todos) {
  const dir = mkdtempSync(join(tmpdir(), "mb-"));
  const out = join(dir, "brief.pdf");
  renderBrief(out, {
    date: "2026-12-09",
    weather: { summary: "City ST 54F clear" },
    events: [{ title: "One-off planning", time: "18:00", place: "Desk", allday: false, canceled: false }],
    todos,
  });
  const buf = readFileSync(out, "latin1");
  rmSync(dir, { recursive: true });
  return buf;
}

describe("renderBrief", () => {
  test("fixture list fits one US Letter page", () => {
    const buf = sheet([{ id: "g", text: "Water the garden", notes: "", tags: [], completed: false }]);
    assert.equal(pageCount(buf), 1);
    assert.match(buf, /\/MediaBox \[0 0 612 792\]/);
    assert.match(buf, /Water the garden/);
    assert.doesNotMatch(buf, /overdue|hire-out|placement|score/i);
  });

  test("long list overflows onto another page", () => {
    const todos = Array.from({ length: 80 }, (_, i) => ({
      id: String(i),
      text: `Garden row ${i}`,
      notes: "",
      tags: [],
      completed: false,
    }));
    assert.ok(pageCount(sheet(todos)) > 1);
  });

  test("header includes weather and today's calendar", () => {
    const buf = sheet([]);
    assert.match(buf, /City ST 54F clear/);
    assert.match(buf, /One-off planning/);
  });

  test("suggested time sits beside the text", () => {
    const buf = sheet([{ id: "g", text: "Water the garden", suggested_time: "morning" }]);
    assert.match(buf, /morning Water the garden/);
  });

  test("missing suggested time prints anytime", () => {
    const buf = sheet([{ id: "i", text: "Send invoice" }]);
    assert.match(buf, /anytime Send invoice/);
  });
});
