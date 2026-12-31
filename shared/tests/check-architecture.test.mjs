import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = join(ROOT, "shared", "check-architecture.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "architecture");

function run(args) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd: ROOT, encoding: "utf8" });
}

function config(name) {
  return ["--config", `shared/tests/fixtures/architecture/${name}/architecture.json`];
}

test("clean layered fixture exits 0", () => {
  const result = run([...config("clean"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 0);
  assert.equal(body.upward.length, 0);
});

test("group cycle is an error", () => {
  const result = run([...config("cycle"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 1);
  const line = body.cycles[0].groups.join(" -> ");
  assert.match(line, /group-a/);
  assert.match(line, /group-b/);
});

test("upward dependency is an error", () => {
  const result = run([...config("upward"), "--json"]);
  assert.equal(result.status, 1);
  const body = JSON.parse(result.stdout);
  assert.ok(body.upward.length >= 1);
  assert.match(body.upward[0].fromFile, /parts\/util\.mjs/);
});

test("single-user shared part warns", () => {
  const result = run([...config("single"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.ok(body.singleUser.some((row) => row.group === "parts" && row.user === "one"));
});

test("co-used cluster suggestion", () => {
  const result = run([...config("cluster"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.ok(body.clusters.some((row) => row.members.includes("p1") && row.members.includes("p2")));
});

test("loose sprawl over max warns", () => {
  const result = run([...config("sprawl"), "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(result.stdout);
  assert.equal(body.loose.over, true);
  assert.ok(body.loose.count > body.loose.max);
  const strict = run([...config("sprawl"), "--strict"]);
  assert.equal(strict.status, 1);
});

test("unused grouped unit warns", () => {
  const result = run([...config("unused"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.ok(body.unused.some((row) => row.group === "parts" || row.group === "features"));
});

test("markdown link edges", () => {
  const result = run([...config("mdlinks"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.cycles.length, 0);
  assert.equal(body.upward.length, 0);
  assert.ok(!body.unused.some((row) => row.group === "parts"));
});

test("config validation error exits 2", () => {
  const result = run(config("bad-config"));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown config key nope|Usage:/);
});
