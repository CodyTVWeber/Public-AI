import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseLcov, pct } from "../check-coverage_lcov.mjs";
import { buildPrompt, buildReport, targetPasses } from "../check-coverage_report.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = join(ROOT, "shared", "check-coverage.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "coverage");

function run(args) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd: ROOT, encoding: "utf8" });
}

test("parseLcov collects uncovered lines and branches", () => {
  const files = parseLcov(`SF:sample.mjs
DA:1,1
DA:2,0
BRDA:2,0,0,0
BRDA:2,0,1,1
end_of_record
`);
  const row = files.get("sample.mjs");
  assert.equal(pct(row.linesHit, row.linesFound), 50);
  assert.equal(pct(row.branchesHit, row.branchesFound), 50);
  assert.deepEqual(row.uncoveredLines, [2]);
  assert.deepEqual(row.uncoveredBranches, [{ line: 2, index: 0 }]);
});

test("js thin coverage exits 1 and emits gap prompt with uncovered", () => {
  const result = run([
    join(FIX, "js-thin", "sample.mjs"),
    "--threshold", "80",
    "--json",
  ]);
  assert.equal(result.status, 1, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.ok, false);
  assert.equal(body.targets[0].pass, false);
  assert.ok(body.targets[0].lines_pct < 80);
  assert.ok(body.targets[0].uncovered_lines.length > 0);
  assert.match(body.prompt, /Coverage thin/);
  assert.match(body.prompt, /uncovered_lines=/);
  assert.ok(body.test_runner.js.includes("experimental-test-coverage"));
});

test("js full coverage exits 0", () => {
  const result = run([
    join(FIX, "js-ok", "sample.mjs"),
    "--threshold", "80",
    "--json",
  ]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.ok, true);
  assert.equal(body.targets[0].pass, true);
  assert.match(body.prompt, /Coverage ok/);
});

test("shell with colocated exercising tests passes", () => {
  const result = run([join(FIX, "sh-ok", "tool.sh"), "--json"]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.targets[0].exercised, true);
  assert.ok(body.targets[0].test_files.some((path) => path.endsWith("tool.test.sh")));
});

test("shell without tests fails", () => {
  const result = run([join(FIX, "sh-thin", "tool.sh"), "--json"]);
  assert.equal(result.status, 1, result.stderr + result.stdout);
  const body = JSON.parse(result.stdout);
  assert.equal(body.targets[0].pass, false);
  assert.match(body.prompt, /no colocated tests/);
});

test("buildPrompt lists runner and threshold for agents", () => {
  const report = buildReport(
    [{
      path: "a.mjs",
      language: "js",
      test_files: [],
      lines_pct: 10,
      branches_pct: 10,
      uncovered_lines: [3],
      uncovered_branches: [{ line: 3, index: 0 }],
      exercised: false,
      error: "no colocated tests",
    }],
    { lines: 80, branches: 80 },
  );
  assert.equal(report.ok, false);
  assert.match(report.prompt, /Threshold lines 80%/);
  assert.match(report.prompt, /Loop until pass; stop after 3 tries/);
  assert.match(report.prompt, /Then simplify/);
  assert.equal(targetPasses(report.targets[0], { lines: 80, branches: 80 }), false);
});

test("usage without paths exits 2", () => {
  const result = run([]);
  assert.equal(result.status, 2);
});

test("unknown config key exits 2", () => {
  const result = run([
    join(FIX, "js-ok", "sample.mjs"),
    "--config", join(FIX, "bad-config.json"),
  ]);
  assert.equal(result.status, 2);
});
