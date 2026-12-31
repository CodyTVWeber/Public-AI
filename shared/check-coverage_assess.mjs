import { existsSync, readdirSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { matchLcovEntry, parseLcov, pct } from "./check-coverage_lcov.mjs";

const JS_EXTS = new Set([".mjs", ".js", ".cjs", ".ts", ".tsx"]);
const SH_EXTS = new Set([".sh"]);
export const NO_TESTS = "no colocated tests";
const FULL_SCORE = 100;

export function assessPath(ctx) {
  const language = languageOf(ctx.absPath);
  if (language === "js") return assessJsTarget(ctx);
  if (language === "sh") return assessPresenceTarget({ ...ctx, language: "sh" });
  return assessPresenceTarget({ ...ctx, language: "other" });
}

export function runNodeCoverage(ctx) {
  return withTempDir((dir) => executeCoverage({ ...ctx, dir }));
}

function assessJsTarget(ctx) {
  const tests = findColocatedTests(ctx.absPath);
  if (!tests.length) return thinJs({ ...ctx, tests, error: NO_TESTS });
  const run = ctx.runCoverage || runNodeCoverage;
  const result = run({ root: ctx.root, target: ctx.absPath, tests });
  return coverageFromRun({ ...ctx, tests, result });
}

function coverageFromRun(ctx) {
  if (ctx.result.status !== 0 && !ctx.result.lcov) return failedJsRun(ctx);
  const entry = matchTargetEntry(ctx);
  if (!entry) return thinJs({ ...ctx, error: "target absent from coverage report" });
  return filledJs(ctx, entry);
}

function failedJsRun(ctx) {
  return {
    ...baseTarget(ctx),
    lines_pct: 0,
    branches_pct: 0,
    uncovered_lines: [],
    uncovered_branches: [],
    exercised: false,
    error: ctx.result.error || `tests exited ${ctx.result.status}`,
  };
}

function filledJs(ctx, entry) {
  return {
    ...baseTarget(ctx),
    lines_pct: pct(entry.linesHit, entry.linesFound),
    branches_pct: pct(entry.branchesHit, entry.branchesFound),
    uncovered_lines: entry.uncoveredLines,
    uncovered_branches: entry.uncoveredBranches,
    exercised: true,
    test_exit: ctx.result.status,
  };
}

function matchTargetEntry(ctx) {
  return matchLcovEntry({
    files: parseLcov(ctx.result.lcov || ""),
    rel: relative(ctx.root, ctx.absPath),
    abs: ctx.absPath,
    base: basename(ctx.absPath),
  });
}

function assessPresenceTarget(ctx) {
  const tests = findColocatedTests(ctx.absPath);
  const stem = basename(ctx.absPath);
  const exercised = tests.some((testPath) => fileMentions(testPath, stem));
  const score = tests.length && exercised ? FULL_SCORE : 0;
  return {
    ...baseTarget({ ...ctx, tests }),
    lines_pct: score,
    branches_pct: score,
    uncovered_lines: [],
    uncovered_branches: [],
    exercised,
    error: presenceError(tests.length, exercised),
  };
}

function thinJs(ctx) {
  return {
    ...baseTarget(ctx),
    lines_pct: 0,
    branches_pct: 0,
    uncovered_lines: [],
    uncovered_branches: [],
    exercised: false,
    error: ctx.error,
  };
}

function baseTarget(ctx) {
  const tests = ctx.tests || [];
  return {
    path: relative(ctx.root, ctx.absPath).split("\\").join("/") || basename(ctx.absPath),
    language: ctx.language || languageOf(ctx.absPath),
    test_files: tests.map((item) => relative(ctx.root, item).split("\\").join("/")),
  };
}

function findColocatedTests(absPath) {
  const dir = dirname(absPath);
  const stem = basename(absPath, extname(absPath));
  const found = new Set();
  collectTests({ folder: dir, stem, found });
  collectTests({ folder: join(dir, "tests"), stem, found });
  return [...found].sort();
}

function languageOf(path) {
  const ext = extname(path);
  if (JS_EXTS.has(ext)) return "js";
  if (SH_EXTS.has(ext)) return "sh";
  return "other";
}

function collectTests(ctx) {
  if (!existsSync(ctx.folder)) return;
  for (const name of readdirSync(ctx.folder)) addTestName(ctx, name);
}

function addTestName(ctx, name) {
  if (!name.startsWith(ctx.stem)) return;
  if (!/\.test\.(mjs|sh)$/.test(name)) return;
  ctx.found.add(join(ctx.folder, name));
}

function presenceError(count, exercised) {
  if (!count) return NO_TESTS;
  if (!exercised) return "tests do not reference the file";
  return undefined;
}

function fileMentions(testPath, stem) {
  return readText(testPath).includes(stem);
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function withTempDir(work) {
  const dir = mkdtempSync(join(tmpdir(), "check-coverage-"));
  try {
    return work(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function executeCoverage(ctx) {
  const lcovPath = join(ctx.dir, "out.lcov");
  const relTarget = relative(ctx.root, ctx.target).split("\\").join("/");
  const args = [
    "--test",
    "--experimental-test-coverage",
    `--test-coverage-include=${relTarget}`,
    "--test-reporter=lcov",
    `--test-reporter-destination=${lcovPath}`,
    ...ctx.tests,
  ];
  const result = spawnSync(process.execPath, args, {
    cwd: ctx.root,
    encoding: "utf8",
    env: coverageEnv(),
  });
  const lcov = existsSync(lcovPath) ? readFileSync(lcovPath, "utf8") : "";
  return { status: result.status ?? 1, lcov, error: result.error?.message };
}

function coverageEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  delete env.NODE_V8_COVERAGE;
  return env;
}
