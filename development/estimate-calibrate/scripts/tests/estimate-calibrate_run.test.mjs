import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "..", "estimate-calibrate_run.mjs");
const CORE = join(HERE, "fixtures", "estimate-calibrate_core.txt");
const CORE_JSON = join(HERE, "fixtures", "estimate-calibrate_core.json");
const SCOPE = [
  "Add search to the index",
  "Export a csv of the records",
  "Paint the lobby mural",
].join("\n");

const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

test("prints a low mid high band and the core checklist", () => {
  const result = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.id, "add-on");
  assert.equal(out.already_covered.length, 2);
  assert.deepEqual(out.net_new, ["Paint the lobby mural"]);
  assert.ok(out.calibrated_hours.low <= out.calibrated_hours.mid);
  assert.ok(out.calibrated_hours.mid <= out.calibrated_hours.high);
  const search = out.what_core_already_covers.find((row) => row.id === "search");
  assert.equal(search.covers.length, 1);
  assert.equal(out.basis.anchors.basis, "mixed");
  assert.equal(out.basis.scale, 0.5);
  assert.ok(out.calibrated_hours.mid < out.basis.standaloneHours);
});

test("actual anchors replace priced hours", () => {
  const result = run(["--id", "done", "--scope", "Export a csv", "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.basis.anchors.min, 8);
  assert.equal(out.basis.anchors.max, 10);
});

test("missing core manifest fails", () => {
  const result = run(["--id", "x", "--scope", "Export a csv", "--core", join(HERE, "missing.txt")]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Core manifest not found/);
});

test("text output lists covered and net-new items", () => {
  const result = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Estimate calibration: add-on/);
  assert.match(result.stdout, /already_covered \(2\):/);
  assert.match(result.stdout, /Paint the lobby mural/);
  assert.match(result.stdout, /calibrated hours \(low \/ mid \/ high\):/);
  assert.match(result.stdout, /What core already covers:/);
});

test("scale flag overrides manifest scale", () => {
  const base = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  const scaled = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--scale", "1", "--json"]);
  assert.equal(base.status, 0, base.stderr);
  assert.equal(scaled.status, 0, scaled.stderr);
  const baseOut = JSON.parse(base.stdout);
  const scaledOut = JSON.parse(scaled.stdout);
  assert.equal(baseOut.basis.scale, 0.5);
  assert.equal(scaledOut.basis.scale, 1);
  assert.notEqual(baseOut.basis.standaloneHours, scaledOut.basis.standaloneHours);
});

test("json manifest matches text manifest output", () => {
  const text = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  const json = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE_JSON, "--json"]);
  assert.equal(text.status, 0, text.stderr);
  assert.equal(json.status, 0, json.stderr);
  assert.deepEqual(JSON.parse(json.stdout), JSON.parse(text.stdout));
});

test("scope file path loads items", () => {
  const dir = mkdtempSync(join(tmpdir(), "estimate-calibrate-"));
  const scopeFile = join(dir, "scope.txt");
  writeFileSync(scopeFile, SCOPE);
  const result = run(["--id", "add-on", "--scope", scopeFile, "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).net_new, ["Paint the lobby mural"]);
});

test("help prints usage", () => {
  const result = run(["--help"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Usage: node estimate-calibrate_run\.mjs/);
});

test("missing required flag fails", () => {
  const result = run(["--scope", SCOPE, "--core", CORE]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Missing --id/);
});

test("unknown flag fails", () => {
  const result = run(["--id", "x", "--scope", "Export a csv", "--core", CORE, "--standalone", "9"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Unknown flag: --standalone/);
});

test("empty scope fails", () => {
  const result = run(["--id", "x", "--scope", "ab", "--core", CORE]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Scope has no items/);
});
