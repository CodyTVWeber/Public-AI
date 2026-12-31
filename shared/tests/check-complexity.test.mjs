import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
  countBranches,
  countTestCases,
  functionStats,
} from "../check-complexity_scan.mjs";
import {
  DEFAULT_THRESHOLDS,
  collectChurn,
  folderRollup,
  hotspotScore,
  scoreFiles,
} from "../check-complexity_report.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BIN = join(ROOT, "shared", "check-complexity.mjs");
const FIX = join(ROOT, "shared", "tests", "fixtures", "complexity");

function run(args, cwd = ROOT) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: "utf8" });
}

function fixture(rel) {
  return readFileSync(join(FIX, rel), "utf8");
}

test("js branch count skips strings and comments", () => {
  const source = fixture("js-branches/sample.mjs");
  assert.equal(countBranches(source, "js"), 11);
  const funcs = functionStats(source, "js");
  assert.equal(funcs.count, 1);
  assert.equal(funcs.maxBranches, 11);
  const withComment = "if (a) return 1;\n" + "/" + "/ if for while && ||\n";
  assert.equal(countBranches(withComment, "js"), 1);
});

test("shell branch count skips comments and counts case arms", () => {
  const source = fixture("sh-branches/sample.sh");
  assert.equal(countBranches(source, "sh"), 8);
  const funcs = functionStats(source, "sh");
  assert.equal(funcs.count, 1);
  assert.equal(funcs.maxBranches, 8);
  const withComment = "if true; then\n" + "# if elif && ||\n" + "true\nfi\n";
  assert.equal(countBranches(withComment, "sh"), 1);
});

test("test case counting for js and shell fixtures", () => {
  assert.equal(countTestCases(fixture("tests-count/unit-cases.mjs"), "js"), 3);
  assert.equal(countTestCases(fixture("tests-count/shell-asserts.sh"), "sh"), 4);
});

test("folder rollup aggregates nested files", () => {
  const result = run([
    "--root", "shared/tests/fixtures/complexity/rollup",
    "--depth", "6",
    "--churn", "0",
    "--json",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(result.stdout);
  const folderA = body.folders.find((row) => row.path.endsWith("rollup/a"));
  assert.ok(folderA, JSON.stringify(body.folders));
  assert.equal(folderA.files, 2);
  assert.ok(folderA.branches >= 5);
  assert.ok(folderA.test_lines + folderA.source_lines > 0);
});

test("hotspot ranking prefers denser low-test files", () => {
  const result = run([
    "--root", join(FIX, "hotspot"),
    "--churn", "0",
    "--json",
    "--top", "2",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const body = JSON.parse(result.stdout);
  assert.equal(body.hotspots.files[0].path.endsWith("big.mjs"), true);
  assert.ok(body.hotspots.files[0].hotspot_score > body.hotspots.files[1].hotspot_score);
});

test("advisory mode exits 0 when thresholds exceeded", () => {
  const result = run([
    "--config", "shared/tests/fixtures/complexity/strict-config.json",
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /threshold flag/);
});

test("strict mode exits 1 when thresholds exceeded", () => {
  const result = run([
    "--config", "shared/tests/fixtures/complexity/strict-config.json",
    "--strict",
  ]);
  assert.equal(result.status, 1, result.stderr + result.stdout);
});

test("unknown config key exits 2", () => {
  const result = run([
    "--config", "shared/tests/fixtures/complexity/bad-config.json",
  ]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown config key/);
});

test("usage error exits 2", () => {
  const result = run(["--nope"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage:/);
});

test("churn uses injected git runner", () => {
  const files = ["a.mjs", "b.mjs"];
  const gitRun = () => "a.mjs\n\na.mjs\nb.mjs\n";
  const map = collectChurn("/tmp", files, 200, gitRun);
  assert.equal(map.get("a.mjs"), 2);
  assert.equal(map.get("b.mjs"), 1);
});

test("hotspot score formula raises for low tests", () => {
  const base = hotspotScore({
    branches: 10,
    lines: 100,
    testsPer100: 50,
    churn: 0,
    maxBranches: 10,
    maxLines: 100,
    maxChurn: 1,
    minTests: 20,
  });
  const low = hotspotScore({
    branches: 10,
    lines: 100,
    testsPer100: 5,
    churn: 0,
    maxBranches: 10,
    maxLines: 100,
    maxChurn: 1,
    minTests: 20,
  });
  assert.ok(low > base);
});

test("scoreFiles attaches reasons from thresholds", () => {
  const rows = scoreFiles(
    [{
      path: "x.mjs",
      lines: 400,
      branches: 50,
      max_function_branches: 12,
      test_cases: 0,
      churn: 0,
    }],
    DEFAULT_THRESHOLDS,
  );
  assert.ok(rows[0].reasons.includes("lines>300"));
  assert.ok(rows[0].reasons.includes("branches>40"));
  assert.ok(rows[0].reasons.includes("function_branches>10"));
});

test("folderRollup depth limits path length", () => {
  const folders = folderRollup(
    [{
      path: "a/b/c/d.mjs",
      lines: 10,
      branches: 2,
      test_cases: 0,
      churn: 0,
      test: false,
    }],
    2,
  );
  const paths = folders.map((row) => row.path).sort();
  assert.deepEqual(paths, [".", "a", "a/b"]);
});
