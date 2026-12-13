import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "..", "estimate-calibrate_run.mjs");
const CORE = join(HERE, "fixtures", "estimate-calibrate_core.txt");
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
