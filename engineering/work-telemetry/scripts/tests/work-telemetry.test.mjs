import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULTS } from "../work-telemetry_lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const EMIT = join(HERE, "..", "work-telemetry_emit.mjs");
const INFER = join(HERE, "..", "work-telemetry_infer.mjs");

test("emit validates and appends with filled ts", () => {
  const file = tempFile("events.jsonl");
  const result = runEmit(file, {
    kind: "edit",
    actor: "human",
    source: "hook",
    project: "alpha",
    work_id: "w1",
  });
  assert.equal(result.status, 0, result.stderr);
  const event = JSON.parse(result.stdout);
  assert.equal(event.kind, "edit");
  assert.match(event.ts, /Z$|^\d{4}-\d{2}-\d{2}T/);
  const lines = readFileSync(file, "utf8").trim().split("\n");
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), event);
});

test("emit rejects bad actor", () => {
  const result = runEmit(tempFile("bad.jsonl"), {
    kind: "x",
    actor: "robot",
    source: "hook",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /actor/);
});

test("emit rejects missing kind", () => {
  const result = runEmit(tempFile("nokind.jsonl"), {
    actor: "human",
    source: "git",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /kind/);
});

test("emit appends a second line", () => {
  const file = tempFile("two.jsonl");
  assert.equal(runEmit(file, baseHuman({ kind: "a" })).status, 0);
  assert.equal(runEmit(file, baseHuman({ kind: "b", ts: "2026-01-01T00:00:00.000Z" })).status, 0);
  assert.equal(readFileSync(file, "utf8").trim().split("\n").length, 2);
});

test("infer lone human point gets pad and floor", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "p", work_id: "w" }),
  ]);
  assert.equal(out.event_count, 1);
  assert.equal(out.unmapped_count, 0);
  assert.equal(out.human_min, DEFAULTS.padBeforeMin + DEFAULTS.padAfterMin);
  assert.equal(out.ai_min, 0);
  assert.equal(out.ai_infra_usd, 0);
});

test("infer bridges short gaps into one burst", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "p", work_id: "w" }),
    human({ ts: "2026-01-01T12:10:00.000Z", project: "p", work_id: "w" }),
  ]);
  const span = 10 + DEFAULTS.padBeforeMin + DEFAULTS.padAfterMin;
  assert.equal(out.human_min, span);
});

test("infer starts a new burst past the bridge gap", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "p", work_id: "w" }),
    human({ ts: "2026-01-01T12:40:00.000Z", project: "p", work_id: "w" }),
  ], ["--bridge-gap-min", "15"]);
  const one = DEFAULTS.padBeforeMin + DEFAULTS.padAfterMin;
  assert.equal(out.human_min, one + one);
});

test("infer applies min burst floor", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "p", work_id: "w" }),
  ], ["--pad-before-min", "0", "--pad-after-min", "0", "--min-burst-min", "5"]);
  assert.equal(out.human_min, 5);
});

test("infer honors explicit duration without double counting overlap", () => {
  const out = runInfer([
    human({
      ts: "2026-01-01T12:00:00.000Z",
      duration_s: 1800,
      project: "p",
      work_id: "w",
    }),
    human({
      ts: "2026-01-01T12:10:00.000Z",
      duration_s: 1800,
      project: "p",
      work_id: "w",
    }),
  ], ["--pad-before-min", "0", "--pad-after-min", "0", "--bridge-gap-min", "0", "--min-burst-min", "0"]);
  assert.equal(out.human_min, 40);
});

test("infer sums ai duration and infra cost", () => {
  const out = runInfer([
    {
      ts: "2026-01-01T12:00:00.000Z",
      kind: "agent",
      actor: "ai",
      source: "cloud-agent",
      project: "p",
      work_id: "w",
      duration_s: 120,
      cost_usd: 1.5,
    },
    {
      ts: "2026-01-01T12:05:00.000Z",
      kind: "db",
      actor: "infra",
      source: "infra",
      project: "p",
      work_id: "w",
      cost_usd: 0.25,
    },
  ]);
  assert.equal(out.human_min, 0);
  assert.equal(out.ai_min, 2);
  assert.equal(out.ai_infra_usd, 1.75);
});

test("infer groups by project and work_id", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "a", work_id: "w1" }),
    human({ ts: "2026-01-01T13:00:00.000Z", project: "b", work_id: "w2" }),
  ], ["--pad-before-min", "0", "--pad-after-min", "0", "--min-burst-min", "5"]);
  assert.equal(out.by_project.a.human_min, 5);
  assert.equal(out.by_project.b.human_min, 5);
  assert.equal(out.by_work_id.w1.event_count, 1);
  assert.equal(out.by_work_id.w2.event_count, 1);
});

test("infer filters by project work-id and time", () => {
  const events = [
    human({ ts: "2026-01-01T10:00:00.000Z", project: "a", work_id: "w1" }),
    human({ ts: "2026-01-01T12:00:00.000Z", project: "a", work_id: "w2" }),
    human({ ts: "2026-01-01T14:00:00.000Z", project: "b", work_id: "w1" }),
  ];
  const out = runInfer(events, [
    "--project", "a",
    "--work-id", "w1",
    "--from", "2026-01-01T09:00:00.000Z",
    "--to", "2026-01-01T11:00:00.000Z",
    "--pad-before-min", "0",
    "--pad-after-min", "0",
    "--min-burst-min", "5",
  ]);
  assert.equal(out.event_count, 1);
  assert.equal(out.human_min, 5);
});

test("infer counts unmapped events", () => {
  const out = runInfer([
    human({ ts: "2026-01-01T12:00:00.000Z", project: "", work_id: "" }),
    human({ ts: "2026-01-01T12:30:00.000Z", project: "a", work_id: "w" }),
  ], ["--pad-before-min", "0", "--pad-after-min", "0", "--min-burst-min", "5"]);
  assert.equal(out.unmapped_count, 1);
  assert.equal(out.event_count, 2);
});

test("infer help exits zero", () => {
  const result = spawnSync(process.execPath, [INFER, "--help"], { encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage/);
});

function runEmit(file, event) {
  return spawnSync(process.execPath, [EMIT, "--file", file, "--event", JSON.stringify(event)], {
    encoding: "utf8",
  });
}

function runInfer(events, extra = []) {
  const file = tempFile("infer.jsonl");
  writeFileSync(file, events.map((event) => JSON.stringify(event)).join("\n") + "\n");
  const result = spawnSync(process.execPath, [INFER, "--file", file, ...extra], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function human(fields) {
  return baseHuman(fields);
}

function baseHuman(fields) {
  return {
    kind: "edit",
    actor: "human",
    source: "hook",
    project: "p",
    work_id: "w",
    ...fields,
  };
}

function tempFile(name) {
  return join(mkdtempSync(join(tmpdir(), "work-telemetry-")), name);
}
