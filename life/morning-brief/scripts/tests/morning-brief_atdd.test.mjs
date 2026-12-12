import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACK = join(HERE, "../..");
const BRIEF = join(PACK, "brief.mjs");
const WRITE = join(PACK, "calendar-write.mjs");
const SAMPLE = join(PACK, "fixtures/sample.ics");
const HIDE = join(PACK, "fixtures/hide-recurring.json");
const EMPTY = join(PACK, "fixtures/rest-day-empty.json");
const FILLED = join(PACK, "fixtures/rest-day-filled.json");
const DEPLOY = join(PACK, "deploy.sh");

function node(script, args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

function byTitle(doc) {
  const events = doc.days.flatMap((d) => d.events.map((e) => [e.title, e]));
  return Object.fromEntries(events);
}

describe("AC-1 system happy", () => {
  test("fixture source writes a PDF file", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac1-"));
    const out = join(dir, "brief.pdf");
    try {
      const r = node(BRIEF, ["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(existsSync(out), true);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("fixture PDF contains sample-brief To-dos lines", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac1-sample-"));
    const out = join(dir, "brief.pdf");
    const sample = readFileSync(join(PACK, "fixtures/sample-brief.txt"), "utf8");
    const lines = sample.split("\n").map((line) => line.trim()).filter(Boolean);
    try {
      const r = node(BRIEF, ["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      const body = readFileSync(out, "latin1");
      for (const line of lines) assert.match(body, new RegExp(escapeRe(pdfString(line))));
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("AC-2 system critical", () => {
  test("empty rest-day matches no profile; filled drops invoice keeps garden", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac2-"));
    const none = join(dir, "none.pdf");
    const empty = join(dir, "empty.pdf");
    const filled = join(dir, "filled.pdf");
    try {
      assert.equal(node(BRIEF, ["--source", "fixture", "--no-print", "--out", none, "--date", "2026-12-06"]).status, 0);
      assert.equal(node(BRIEF, ["--source", "fixture", "--no-print", "--out", empty, "--date", "2026-12-06", "--rest-day", EMPTY]).status, 0);
      assert.equal(node(BRIEF, ["--source", "fixture", "--no-print", "--out", filled, "--date", "2026-12-06", "--rest-day", FILLED]).status, 0);
      const a = readFileSync(none, "latin1");
      const b = readFileSync(empty, "latin1");
      const c = readFileSync(filled, "latin1");
      for (const body of [a, b]) {
        assert.match(body, /Water the garden/);
        assert.match(body, /Send invoice/);
      }
      assert.match(c, /Water the garden/);
      assert.doesNotMatch(c, /Send invoice/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("AC-7 api happy", () => {
  test("sample.ics recurring true on RRULE and RECURRENCE-ID, omitted on one-off", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac7-"));
    const out = join(dir, "calendar.json");
    try {
      const r = node(WRITE, ["--ics", SAMPLE, "--out", out]);
      assert.equal(r.status, 0, r.stderr);
      const events = byTitle(JSON.parse(readFileSync(out, "utf8")));
      assert.equal(events["Team standup"].recurring, true);
      assert.equal(events["Weekly review"].recurring, true);
      assert.equal("recurring" in events["One-off planning"], false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("AC-8 api critical", () => {
  test("hide-recurring fixture drops recurring standup, keeps one-off and all-day, empty hides nothing", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac8-"));
    const cal = join(dir, "calendar.json");
    const emptyHide = join(dir, "hide.json");
    const outHide = join(dir, "hide.pdf");
    const outEmpty = join(dir, "empty.pdf");
    writeFileSync(cal, JSON.stringify({
      title: "calendar",
      days: [{
        date: "12/9",
        events: [
          { title: "Team standup", time: "15:00", place: "", allday: false, canceled: false, recurring: true },
          { title: "Team standup", time: "16:00", place: "", allday: false, canceled: false, recurring: false },
          { title: "Team standup", time: "", place: "", allday: true, canceled: false, recurring: true },
        ],
      }],
    }));
    writeFileSync(emptyHide, JSON.stringify({ hide_title_patterns: [] }));
    try {
      const hidden = node(BRIEF, ["--source", "fixture", "--no-print", "--out", outHide, "--date", "2026-12-09", "--calendar", cal, "--hide", HIDE]);
      const shown = node(BRIEF, ["--source", "fixture", "--no-print", "--out", outEmpty, "--date", "2026-12-09", "--calendar", cal, "--hide", emptyHide]);
      assert.equal(hidden.status, 0, hidden.stderr);
      assert.equal(shown.status, 0, shown.stderr);
      const a = readFileSync(outHide, "latin1");
      const b = readFileSync(outEmpty, "latin1");
      assert.match(a, /16:00 Team standup/);
      assert.match(a, /all day Team standup/);
      assert.doesNotMatch(a, /15:00 Team standup/);
      assert.match(b, /15:00 Team standup/);
      assert.match(b, /16:00 Team standup/);
      assert.match(b, /all day Team standup/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("AC-4 and AC-5 deploy", () => {
  test("copies differing unit, daemon-reload, no start enable restart, pin SHA tree", () => {
    const dir = mkdtempSync(join(tmpdir(), "ac45-"));
    try {
      const repo = join(dir, "repo");
      mkdirSync(join(repo, "systemd"), { recursive: true });
      writeFileSync(join(repo, "marker.txt"), "v1\n");
      writeFileSync(join(repo, "systemd/morning-brief.service"), "[Service]\nWorkingDirectory={{WORKING_DIRECTORY}}\nExecStart={{EXEC_START}}\nExecStartPre={{EXEC_START_PRE}}\n");
      writeFileSync(join(repo, "systemd/morning-brief.timer"), "[Timer]\nOnCalendar={{ON_CALENDAR}}\n");
      gitInit(repo);
      const sha1 = gitCommit(repo, "one");
      writeFileSync(join(repo, "marker.txt"), "v2\n");
      gitCommit(repo, "two");
      writeFileSync(join(dir, "pin"), `${sha1}\n`);
      writeFileSync(join(dir, "config.json"), JSON.stringify({
        working_directory: join(dir, "deploy"),
        exec_start: "/bin/true",
        exec_start_pre: "/bin/true",
        on_calendar: "*-*-* 06:30:00",
      }));
      const bin = join(dir, "bin");
      mkdirSync(bin);
      const log = join(dir, "systemctl.log");
      writeFileSync(join(bin, "systemctl"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${log}"\n`);
      chmodSync(join(bin, "systemctl"), 0o755);
      const xdg = join(dir, "xdg");
      mkdirSync(join(xdg, "systemd/user"), { recursive: true });
      writeFileSync(join(xdg, "systemd/user/morning-brief.service"), "OLD\n");
      const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: xdg };
      const r = spawnSync("bash", [DEPLOY, "--pin", join(dir, "pin"), "--repo", repo, "--deploy", join(dir, "deploy"), "--config", join(dir, "config.json")], { encoding: "utf8", env });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(readFileSync(join(dir, "deploy/marker.txt"), "utf8"), "v1\n");
      const spy = readFileSync(log, "utf8");
      assert.match(spy, /--user daemon-reload/);
      assert.doesNotMatch(spy, /\bstart\b|\benable\b|\brestart\b/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

function pdfString(text) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function escapeRe(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function gitInit(dir) {
  spawnSync("git", ["-C", dir, "init", "-q"]);
  spawnSync("git", ["-C", dir, "config", "user.email", "dev"]);
  spawnSync("git", ["-C", dir, "config", "user.name", "Example"]);
}

function gitCommit(dir, msg) {
  spawnSync("git", ["-C", dir, "add", "."]);
  spawnSync("git", ["-C", dir, "commit", "-qm", msg]);
  return spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
}
