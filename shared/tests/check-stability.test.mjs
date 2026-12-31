import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = join(ROOT, "shared", "check-stability.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "stability");

function json(args) {
  const result = run([...args, "--json"]);
  return { result, body: result.stdout.trim() ? JSON.parse(result.stdout) : null };
}

function run(args) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd: ROOT, encoding: "utf8" });
}

test("isolated unit has Ca Ce I zero", () => {
  const { result, body } = json(["--root", join(FIX, "isolated"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(body.units.length, 1);
  assert.equal(body.units[0].ca, 0);
  assert.equal(body.units[0].ce, 0);
  assert.equal(body.units[0].i, 0);
});

test("folder metrics Ca Ce I and stable-to-unstable violation", () => {
  const { result, body } = json([
    "--root",
    join(FIX, "violation"),
    "--unit",
    "folder",
    "--depth",
    "1",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const base = body.units.find((row) => row.unit.endsWith("/base") || row.unit === "base");
  const tip = body.units.find((row) => row.unit.endsWith("/tip") || row.unit === "tip");
  assert.ok(base);
  assert.ok(tip);
  assert.equal(base.ca, 3);
  assert.equal(base.ce, 1);
  assert.equal(base.i, 0.25);
  assert.equal(tip.ca, 1);
  assert.equal(tip.ce, 3);
  assert.equal(tip.i, 0.75);
  assert.equal(body.cycles.length, 0);
  assert.equal(body.violations.length, 1);
  assert.match(body.violations[0].from, /base$/);
  assert.match(body.violations[0].to, /tip$/);
  assert.ok(body.violations[0].example.includes("->"));
});

test("margin suppresses violation", () => {
  const { result, body } = json([
    "--root",
    join(FIX, "margin"),
    "--unit",
    "folder",
    "--depth",
    "1",
    "--margin",
    "0.6",
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(body.violations.length, 0);
});

test("unit cycle exits 1", () => {
  const { result, body } = json(["--root", join(FIX, "cycle"), "--unit", "folder", "--depth", "1"]);
  assert.equal(result.status, 1);
  assert.equal(body.cycles.length, 1);
  const line = body.cycles[0].join(" -> ");
  assert.match(line, /a/);
  assert.match(line, /b/);
});

test("hub flags high Ca and Ce", () => {
  const { result, body } = json([
    "--root",
    join(FIX, "hub"),
    "--unit",
    "folder",
    "--depth",
    "1",
    "--hub-ca",
    "2",
    "--hub-ce",
    "2",
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(body.hubs.some((name) => name.endsWith("core") || name === "core"));
  const core = body.units.find((row) => row.unit.endsWith("core") || row.unit === "core");
  assert.equal(core.hub, true);
  assert.ok(core.ca >= 2);
  assert.ok(core.ce >= 2);
});

test("file mode units are files", () => {
  const { result, body } = json(["--root", join(FIX, "filemode"), "--unit", "file"]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(body.units.some((row) => row.unit.endsWith("x/x.mjs")));
  assert.ok(body.units.some((row) => row.unit.endsWith("y/y.mjs")));
});

test("group mode uses architecture groups", () => {
  const { result, body } = json([
    "--root",
    join(FIX, "groupmode"),
    "--unit",
    "group",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const names = body.units.map((row) => row.unit).sort();
  assert.deepEqual(names, ["alpha", "beta"]);
  const alpha = body.units.find((row) => row.unit === "alpha");
  const beta = body.units.find((row) => row.unit === "beta");
  assert.equal(alpha.ce, 1);
  assert.equal(alpha.ca, 0);
  assert.equal(alpha.i, 1);
  assert.equal(beta.ce, 0);
  assert.equal(beta.ca, 1);
  assert.equal(beta.i, 0);
});

test("group mode reads shared/architecture.json", () => {
  const { result, body } = json([
    "--config",
    "shared/stability.json",
    "--unit",
    "group",
  ]);
  assert.notEqual(result.status, 2, result.stderr);
  assert.ok(body.units.length > 0);
  assert.ok(body.units.some((row) => row.unit === "shared-parts" || row.unit.startsWith("shared")));
});

test("unknown config key exits 2", () => {
  const result = run(["--config", "shared/tests/fixtures/stability/bad-config/stability.json"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown config key/);
});

test("strict fails on violation; default warns", () => {
  const soft = run([
    "--root",
    join(FIX, "violation"),
    "--unit",
    "folder",
    "--depth",
    "1",
    "--json",
  ]);
  assert.equal(soft.status, 0, soft.stderr);
  const hard = run([
    "--root",
    join(FIX, "violation"),
    "--unit",
    "folder",
    "--depth",
    "1",
    "--strict",
    "--json",
  ]);
  assert.equal(hard.status, 1);
});

test("usage error exits 2", () => {
  const result = run(["--nope"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
});
