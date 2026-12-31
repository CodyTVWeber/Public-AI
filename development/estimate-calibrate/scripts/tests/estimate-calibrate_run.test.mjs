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
const PRICED = join(HERE, "fixtures", "estimate-calibrate_priced.txt");
const ACTUAL = join(HERE, "fixtures", "estimate-calibrate_actual.txt");
const PARTIAL = join(HERE, "fixtures", "estimate-calibrate_partial.txt");
const NO_SCALE = join(HERE, "fixtures", "estimate-calibrate_noscale.txt");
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

test("direct overlap records capability ids and via phrases", () => {
  const result = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const covered = JSON.parse(result.stdout).already_covered;
  assert.equal(covered[0].overlap, "direct");
  assert.deepEqual(covered[0].capabilities, ["search"]);
  assert.equal(covered[0].via, "search");
  assert.equal(covered[1].overlap, "direct");
  assert.deepEqual(covered[1].capabilities, ["export"]);
});

test("partial overlap uses shared token strength", () => {
  const result = run(["--id", "ui", "--scope", "building widgets quickly", "--core", PARTIAL, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const hit = JSON.parse(result.stdout).already_covered[0];
  assert.equal(hit.overlap, "partial");
  assert.deepEqual(hit.capabilities, ["widget"]);
  assert.match(hit.via, /widget/);
  assert.match(hit.via, /build/);
});

test("actual anchors replace priced hours", () => {
  const result = run(["--id", "done", "--scope", "Export a csv", "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.basis.anchors.min, 8);
  assert.equal(out.basis.anchors.max, 10);
});

test("anchor basis is priced mixed or actual", () => {
  const priced = run(["--id", "p", "--scope", "Add search to the index", "--core", PRICED, "--json"]);
  const mixed = run(["--id", "m", "--scope", "Add search to the index", "--core", CORE, "--json"]);
  const actual = run(["--id", "a", "--scope", "Add search to the index", "--core", ACTUAL, "--json"]);
  assert.equal(priced.status, 0, priced.stderr);
  assert.equal(mixed.status, 0, mixed.stderr);
  assert.equal(actual.status, 0, actual.stderr);
  assert.equal(JSON.parse(priced.stdout).basis.anchors.basis, "priced");
  assert.equal(JSON.parse(mixed.stdout).basis.anchors.basis, "mixed");
  assert.equal(JSON.parse(actual.stdout).basis.anchors.basis, "actual");
});

test("standalone flag sets known full-module hours", () => {
  const result = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--standalone", "20", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const basis = JSON.parse(result.stdout).basis;
  assert.equal(basis.standaloneHours, 20);
  assert.equal(basis.scaledStandaloneHours, 10);
  assert.equal(basis.mid, 3.3);
  assert.equal(basis.low, 3);
  assert.equal(basis.high, 4.3);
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

test("default scale is one when manifest omits scale", () => {
  const result = run(["--id", "x", "--scope", "Add search", "--core", NO_SCALE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const basis = JSON.parse(result.stdout).basis;
  assert.equal(basis.scale, 1);
  assert.equal(basis.standaloneHours, 3.3);
});

test("json manifest matches text manifest output", () => {
  const text = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  const json = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE_JSON, "--json"]);
  assert.equal(text.status, 0, text.stderr);
  assert.equal(json.status, 0, json.stderr);
  assert.deepEqual(JSON.parse(json.stdout), JSON.parse(text.stdout));
});

test("manifest comment lines are ignored", () => {
  const dir = mkdtempSync(join(tmpdir(), "estimate-calibrate-"));
  const core = join(dir, "core.txt");
  writeFileSync(core, "# ignore\n" + [
    "scale 0.5",
    "hours-per-item 6",
    "anchor priced-a 10",
    "anchor done-b 20 actual 8",
    "capability search | Search | search, index | finds records",
    "capability export | Export | export, csv | writes a file",
  ].join("\n") + "\n");
  const commented = run(["--id", "add-on", "--scope", SCOPE, "--core", core, "--json"]);
  const plain = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE, "--json"]);
  assert.equal(commented.status, 0, commented.stderr);
  assert.deepEqual(JSON.parse(commented.stdout), JSON.parse(plain.stdout));
});

test("scope file path loads items", () => {
  const dir = mkdtempSync(join(tmpdir(), "estimate-calibrate-"));
  const scopeFile = join(dir, "scope.txt");
  writeFileSync(scopeFile, SCOPE);
  const result = run(["--id", "add-on", "--scope", scopeFile, "--core", CORE, "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).net_new, ["Paint the lobby mural"]);
});

test("scope splits numbered bullets and semicolons", () => {
  const result = run([
    "--id", "x",
    "--scope", "1. Add search to the index; Export a csv\n- Paint mural here now",
    "--core", CORE,
    "--json",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.deepEqual(out.already_covered.map((row) => row.item), ["Add search to the index", "Export a csv"]);
  assert.deepEqual(out.net_new, ["Paint mural here now"]);
});

test("text output lists covered and net-new items", () => {
  const result = run(["--id", "add-on", "--scope", SCOPE, "--core", CORE]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Estimate calibration: add-on/);
  assert.match(result.stdout, /already_covered \(2\):/);
  assert.match(result.stdout, /Paint the lobby mural/);
  assert.match(result.stdout, /calibrated hours \(low \/ mid \/ high\):/);
  assert.match(result.stdout, /What core already covers:/);
  assert.match(result.stdout, /\[x\] search Search/);
});

test("help prints usage for --help and -h", () => {
  for (const flag of ["--help", "-h"]) {
    const result = run([flag]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Usage: node estimate-calibrate_run\.mjs/);
    assert.match(result.stdout, /--scale/);
    assert.match(result.stdout, /--standalone/);
    assert.match(result.stdout, /--json/);
  }
});

test("missing required flag fails", () => {
  const result = run(["--scope", SCOPE, "--core", CORE]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Missing --id/);
});

test("missing core manifest fails", () => {
  const result = run(["--id", "x", "--scope", "Export a csv", "--core", join(HERE, "missing.txt")]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Core manifest not found/);
});

test("unknown flag fails", () => {
  const result = run(["--id", "x", "--scope", "Export a csv", "--core", CORE, "--nope", "1"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Unknown flag: --nope/);
});

test("empty scope fails", () => {
  const result = run(["--id", "x", "--scope", "ab", "--core", CORE]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Scope has no items/);
});

test("manifest without anchors fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "estimate-calibrate-"));
  const core = join(dir, "core.txt");
  writeFileSync(core, "capability search | Search | search |\n");
  const result = run(["--id", "x", "--scope", "Add search", "--core", core]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Core manifest needs at least one anchor with hours/);
});

test("negative scale fails", () => {
  const result = run(["--id", "x", "--scope", "Add search", "--core", CORE, "--scale", "-1"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /non-negative number/);
});
