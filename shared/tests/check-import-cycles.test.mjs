import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = join(ROOT, "shared", "check-import-cycles.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "import-cycles");

function run(args, cwd = ROOT) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: "utf8" });
}

test("no cycle exits 0", () => {
  const result = run(["--root", join(FIX, "no-cycle")]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "");
});

test("two-file static import cycle", () => {
  const result = run(["--root", join(FIX, "two-cycle"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const line = body.cycles[0].join(" -> ");
  assert.match(line, /two-cycle\/a\.mjs/);
  assert.match(line, /two-cycle\/b\.mjs/);
  assert.equal(body.cycles[0][0], body.cycles[0].at(-1));
});

test("three-file cycle mixes re-export, import(), and require", () => {
  const result = run(["--root", join(FIX, "three-cycle")]);
  assert.equal(result.status, 1);
  const line = result.stdout.trim();
  assert.match(line, /a\.mjs/);
  assert.match(line, /b\.mjs/);
  assert.match(line, /c\.mjs/);
  assert.equal(line.split("\n").length, 1);
});

test("cycle prints once from several start points", () => {
  const result = run(["--root", join(FIX, "multi-start"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
});

test("index resolution follows directory import", () => {
  const result = run(["--root", join(FIX, "index-resolve"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const joined = body.cycles[0].join(" ");
  assert.match(joined, /entry\.mjs/);
  assert.match(joined, /pkg\/index\.mjs/);
});

test("extensionless tsx import cycle", () => {
  const result = run(["--root", join(FIX, "tsx-cycle"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const joined = body.cycles[0].join(" ");
  assert.match(joined, /a\.tsx/);
  assert.match(joined, /b\.tsx/);
});

test("index.ts resolution", () => {
  const result = run(["--root", join(FIX, "index-ts"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const joined = body.cycles[0].join(" ");
  assert.match(joined, /entry\.ts/);
  assert.match(joined, /pkg\/index\.ts/);
});

test("jsx extensionless cycle", () => {
  const result = run(["--root", join(FIX, "jsx-cycle"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const joined = body.cycles[0].join(" ");
  assert.match(joined, /a\.jsx/);
  assert.match(joined, /b\.jsx/);
});

test("custom --ext order wins", () => {
  const defaultOrder = run(["--root", join(FIX, "ext-order"), "--json"]);
  assert.equal(defaultOrder.status, 0, defaultOrder.stdout + defaultOrder.stderr);
  const tsFirst = run([
    "--root",
    join(FIX, "ext-order"),
    "--ext",
    ".ts,.mjs,.js",
    "--json",
  ]);
  assert.equal(tsFirst.status, 1);
  const body = JSON.parse(tsFirst.stdout);
  assert.equal(body.cycles.length, 1);
  assert.match(body.cycles[0].join(" "), /peer\.ts/);
});

test("config extensions order wins", () => {
  const result = run([
    "--config",
    "shared/tests/fixtures/import-cycles/config-ext/import-cycles.json",
  ]);
  assert.equal(result.status, 1, result.stderr + result.stdout);
  assert.match(result.stdout, /peer\.ts/);
});

test("roots include and exclude config", () => {
  const result = run([
    "--config",
    "shared/tests/fixtures/import-cycles/config-roots/import-cycles.json",
  ]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
});

test("usage error exits 2", () => {
  const result = run(["--nope"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
});

test("Public-AI scoped roots have no cycles", () => {
  const result = run(["--config", "shared/import-cycles.json"]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
