import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CYCLES = join(ROOT, "shared", "check-import-cycles.mjs");
const STABILITY = join(ROOT, "shared", "check-stability.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "code-graph");

test("kotlin sdp core depends on unstable feature", () => {
  const { result, body } = stability([
    "--root",
    join(FIX, "kotlin-sdp"),
    "--unit",
    "folder",
    "--depth",
    "1",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const core = unit(body, "core");
  const feature = unit(body, "feature");
  assert.equal(core.ca, 3);
  assert.equal(core.ce, 1);
  assert.equal(core.i, 0.25);
  assert.equal(feature.ca, 1);
  assert.equal(feature.ce, 3);
  assert.equal(feature.i, 0.75);
  assert.equal(body.violations.length, 1);
  assert.match(body.violations[0].from, /core$/);
  assert.match(body.violations[0].to, /feature$/);
});

test("kotlin import cycle", () => {
  const result = cycles(["--root", join(FIX, "kotlin-cycle"), "--json"]);
  assert.equal(result.status, 1, result.stderr);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const line = body.cycles[0].join(" ");
  assert.match(line, /A\.kt/);
  assert.match(line, /B\.kt/);
});

test("kotlin wildcard import edges", () => {
  const { result, body } = stability(["--root", join(FIX, "kotlin-wild"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  const app = fileUnit(body, "App.kt");
  assert.equal(app.ce, 2);
  assert.equal(fileUnit(body, "One.kt").ca, 1);
  assert.equal(fileUnit(body, "Two.kt").ca, 1);
});

test("kotlin same-package implicit reference", () => {
  const { result, body } = stability(["--root", join(FIX, "kotlin-same"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "Alpha.kt").ce, 1);
  assert.equal(fileUnit(body, "Beta.kt").ca, 1);
});

test("kotlin alias import", () => {
  const { result, body } = stability(["--root", join(FIX, "kotlin-alias"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "App.kt").ce, 1);
  assert.equal(fileUnit(body, "Tool.kt").ca, 1);
});

test("gradle source roots resolve", () => {
  const { result, body } = stability(["--root", join(FIX, "gradle"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "App.kt").ce, 1);
  assert.equal(fileUnit(body, "App.kt").ca, 1);
  assert.equal(fileUnit(body, "Lib.kt").ca, 1);
  assert.equal(fileUnit(body, "AppTest.kt").ce, 1);
});

test("java smoke edges", () => {
  const { result, body } = stability(["--root", join(FIX, "java-smoke"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "App.java").ce, 1);
  assert.equal(fileUnit(body, "Use.java").ce, 1);
  assert.equal(fileUnit(body, "Lib.java").ca, 2);
});

test("python smoke edges", () => {
  const { result, body } = stability(["--root", join(FIX, "python-smoke"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "app.py").ce, 1);
  assert.equal(fileUnit(body, "util.py").ca, 1);
  assert.ok(fileUnit(body, "main.py").ce >= 1);
});

test("csharp smoke edges", () => {
  const { result, body } = stability(["--root", join(FIX, "csharp-smoke"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fileUnit(body, "App.cs").ce, 1);
  assert.equal(fileUnit(body, "Tool.cs").ca, 1);
});

test("unknown language exits 2", () => {
  const result = spawnSync(
    process.execPath,
    [STABILITY, "--config", join(FIX, "bad-language.json")],
    { cwd: ROOT, encoding: "utf8" },
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown language/);
});

function cycles(args) {
  return spawnSync(process.execPath, [CYCLES, ...args], { cwd: ROOT, encoding: "utf8" });
}

function stability(args) {
  const result = spawnSync(process.execPath, [STABILITY, ...args, "--json"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  return { result, body: result.stdout.trim() ? JSON.parse(result.stdout) : null };
}

function unit(body, name) {
  const row = body.units.find((item) => item.unit.endsWith(`/${name}`) || item.unit === name);
  assert.ok(row, name);
  return row;
}

function fileUnit(body, suffix) {
  const row = body.units.find((item) => item.unit.endsWith(suffix));
  assert.ok(row, suffix);
  return row;
}
