import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { listSourceFiles } from "./list-source-files.mjs";
import {
  countLines,
  fileLanguage,
  isTestPath,
  scanSource,
} from "./check-complexity_scan.mjs";

export const DEFAULT_THRESHOLDS = {
  file_lines: 300,
  file_branches: 40,
  function_branches: 10,
  folder_files: 25,
  folder_source_lines: 1500,
  tests_per_100_branches: 20,
};

export const FILE_LINES_WARN = 200;
export const FILE_LINES_HARD = 400;

export function analyzeRepo(repoRoot, config, opts = {}) {
  const files = listSourceFiles(repoRoot, config);
  const churn = opts.churnMap || new Map();
  const fileRows = files.map((rel) => fileMetrics(repoRoot, rel, churn));
  const folders = folderRollup(fileRows, config.depth);
  const scoredFiles = scoreFiles(fileRows, config.thresholds);
  const scoredFolders = scoreFolders(folders, config.thresholds);
  const exceeded = collectExceeded(scoredFiles, scoredFolders, config.thresholds);
  return {
    files: scoredFiles,
    folders: scoredFolders,
    hotspots: {
      files: topRows(scoredFiles, config.top),
      folders: topRows(scoredFolders, config.top),
    },
    exceeded,
  };
}

export function fileMetrics(repoRoot, rel, churnMap) {
  const abs = join(repoRoot, rel);
  const source = readFileSync(abs, "utf8");
  const language = fileLanguage(rel);
  const scanned = scanSource(source, language);
  return {
    path: rel,
    language,
    lines: countLines(source, language),
    bytes: Buffer.byteLength(source, "utf8"),
    branches: scanned.branches,
    functions: scanned.functions.count,
    max_function_branches: scanned.functions.maxBranches,
    test: isTestPath(rel),
    test_cases: scanned.testCases,
    churn: churnMap.get(rel) || 0,
  };
}

export function folderRollup(files, depth) {
  const map = new Map();
  for (const file of files) {
    for (const folder of foldersFor(file.path, depth)) {
      const row = map.get(folder) || blankFolder(folder);
      addFileToFolder(row, file);
      map.set(folder, row);
    }
  }
  return [...map.values()].map(finalizeFolder).sort((a, b) => a.path.localeCompare(b.path));
}

export function scoreFiles(files, thresholds) {
  const maxBranches = Math.max(1, ...files.map((row) => row.branches), thresholds.file_branches);
  const maxLines = Math.max(1, ...files.map((row) => row.lines), thresholds.file_lines);
  const maxChurn = Math.max(1, ...files.map((row) => row.churn));
  return files.map((row) => {
    const testsPer100 = testsPerHundred(row.test_cases, row.branches);
    const score = hotspotScore({
      branches: row.branches,
      lines: row.lines,
      testsPer100,
      churn: row.churn,
      maxBranches,
      maxLines,
      maxChurn,
      minTests: thresholds.tests_per_100_branches,
    });
    return {
      ...row,
      tests_per_100_branches: testsPer100,
      hotspot_score: score,
      reasons: fileReasons(row, thresholds, testsPer100),
    };
  });
}

export function scoreFolders(folders, thresholds) {
  const maxBranches = Math.max(1, ...folders.map((row) => row.branches), 1);
  const maxLines = Math.max(1, ...folders.map((row) => row.source_lines), thresholds.folder_source_lines);
  const maxChurn = Math.max(1, ...folders.map((row) => row.churn));
  return folders.map((row) => {
    const testsPer100 = testsPerHundred(row.test_cases, row.branches);
    const score = hotspotScore({
      branches: row.branches,
      lines: row.source_lines,
      testsPer100,
      churn: row.churn,
      maxBranches,
      maxLines,
      maxChurn,
      minTests: thresholds.tests_per_100_branches,
    });
    return {
      ...row,
      tests_per_100_branches: testsPer100,
      hotspot_score: score,
      reasons: folderReasons(row, thresholds, testsPer100),
    };
  });
}

export function hotspotScore(ctx) {
  const normBranches = ctx.branches / ctx.maxBranches;
  const normLines = ctx.lines / ctx.maxLines;
  const lowTests = ctx.testsPer100 < ctx.minTests;
  const testFactor = lowTests ? ctx.minTests / Math.max(ctx.testsPer100, 1) : 1;
  const churnFactor = 1 + ctx.churn / ctx.maxChurn;
  return round4(normBranches * normLines * testFactor * churnFactor);
}

export function collectChurn(repoRoot, files, commitLimit, gitRun) {
  const map = new Map();
  for (const rel of files) map.set(rel, 0);
  if (!gitRun || commitLimit <= 0) return map;
  const log = gitRun(repoRoot, ["log", "-n", String(commitLimit), "--name-only", "--pretty=format:"]);
  if (!log) return map;
  for (const line of log.split("\n")) {
    const rel = line.trim();
    if (!rel || !map.has(rel)) continue;
    map.set(rel, (map.get(rel) || 0) + 1);
  }
  return map;
}

function collectExceeded(files, folders, thresholds) {
  const rows = [];
  for (const file of files) {
    for (const reason of file.reasons) rows.push({ kind: "file", path: file.path, reason });
  }
  for (const folder of folders) {
    for (const reason of folder.reasons) rows.push({ kind: "folder", path: folder.path, reason });
  }
  return rows;
}

function topRows(rows, top) {
  return [...rows]
    .sort((a, b) => b.hotspot_score - a.hotspot_score || b.branches - a.branches || a.path.localeCompare(b.path))
    .slice(0, top);
}

function foldersFor(path, depth) {
  const parts = path.split("/");
  const folders = ["."];
  const max = Math.min(depth, parts.length - 1);
  for (let index = 1; index <= max; index += 1) {
    folders.push(parts.slice(0, index).join("/"));
  }
  return folders;
}

function blankFolder(path) {
  return {
    path,
    files: 0,
    source_lines: 0,
    test_lines: 0,
    branches: 0,
    test_cases: 0,
    churn: 0,
    largest_file: null,
    max_branch_file: null,
  };
}

function addFileToFolder(row, file) {
  row.files += 1;
  row.branches += file.branches;
  row.test_cases += file.test_cases;
  row.churn += file.churn;
  if (file.test) row.test_lines += file.lines;
  else row.source_lines += file.lines;
  row.largest_file = pickLarger(row.largest_file, file, "lines");
  row.max_branch_file = pickLarger(row.max_branch_file, file, "branches");
}

function finalizeFolder(row) {
  return {
    ...row,
    largest_file: row.largest_file ? row.largest_file.path : null,
    max_branch_file: row.max_branch_file ? row.max_branch_file.path : null,
  };
}

function pickLarger(current, file, key) {
  if (!current) return file;
  if (file[key] > current[key]) return file;
  return current;
}

function testsPerHundred(testCases, branches) {
  if (branches <= 0) return testCases > 0 ? Number.POSITIVE_INFINITY : 0;
  return round4((testCases * 100) / branches);
}

function fileReasons(row, thresholds, testsPer100) {
  const reasons = [];
  if (row.lines > thresholds.file_lines) reasons.push(`lines>${thresholds.file_lines}`);
  if (row.branches > thresholds.file_branches) reasons.push(`branches>${thresholds.file_branches}`);
  if (row.max_function_branches != null && row.max_function_branches > thresholds.function_branches) {
    reasons.push(`function_branches>${thresholds.function_branches}`);
  }
  if (row.branches > 0 && testsPer100 < thresholds.tests_per_100_branches) {
    reasons.push(`tests_per_100_branches<${thresholds.tests_per_100_branches}`);
  }
  return reasons;
}

function folderReasons(row, thresholds, testsPer100) {
  const reasons = [];
  if (row.files > thresholds.folder_files) reasons.push(`files>${thresholds.folder_files}`);
  if (row.source_lines > thresholds.folder_source_lines) {
    reasons.push(`source_lines>${thresholds.folder_source_lines}`);
  }
  if (row.branches > 0 && testsPer100 < thresholds.tests_per_100_branches) {
    reasons.push(`tests_per_100_branches<${thresholds.tests_per_100_branches}`);
  }
  return reasons;
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}
