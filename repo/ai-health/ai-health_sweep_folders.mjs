import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gitFiles } from "./ai-health_fs.mjs";
import { defaultThresholds, flagFolders } from "./ai-health_sweep_flags.mjs";

export const DEFAULT_DEPTH = 3;
export const TOP_FOLDERS = 15;
export const THRESHOLDS_REL = "ai-health_sweep_thresholds.json";
const RATIO_DIGITS = 3;

const CODE_EXT = /\.(mjs|cjs|js|jsx|ts|tsx|sh|bash|py|rb|go|rs|java|kt|kts|sql)$/;
const DOC_EXT = /\.md$/;
const TEST_NAME = /\.test\./;

export function folderMetrics(root, opts = {}) {
  const depth = opts.depth ?? DEFAULT_DEPTH;
  const thresholds = opts.thresholds || loadThresholds(opts.thresholdPath);
  const files = (opts.files || gitFiles(root)).filter((rel) => !rel.startsWith("."));
  const rows = folderRows(root, files, depth);
  return {
    depth,
    thresholds,
    totals: repoTotals(root, files),
    folders: rankFolders(rows).slice(0, TOP_FOLDERS),
    all_folders: rows,
    scrutinize: flagFolders(rows, thresholds),
  };
}

export function sizeDelta(current, prior) {
  const cur = current?.totals || emptyTotals();
  const old = prior?.totals || emptyTotals();
  return {
    lines: metricDelta(old.lines, cur.lines),
    words: metricDelta(old.words, cur.words),
    source_lines: metricDelta(old.source_lines, cur.source_lines),
  };
}

export function loadThresholds(path) {
  const file = path || join(dirname(fileURLToPath(import.meta.url)), THRESHOLDS_REL);
  try {
    return { ...defaultThresholds(), ...JSON.parse(readFileSync(file, "utf8")) };
  } catch {
    return defaultThresholds();
  }
}

export { flagFolders, folderRows };

function folderRows(root, files, depth) {
  const folders = folderSet(files, depth);
  return [...folders].sort().map((folder) => metricsOf(root, folder, filesUnder(files, folder)));
}

function folderSet(files, depth) {
  const set = new Set([""]);
  for (const rel of files) {
    const parts = rel.split("/");
    const max = Math.min(parts.length - 1, depth);
    for (let i = 1; i <= max; i += 1) set.add(parts.slice(0, i).join("/"));
  }
  return set;
}

function filesUnder(files, folder) {
  if (!folder) return files;
  const prefix = `${folder}/`;
  return files.filter((rel) => rel.startsWith(prefix));
}

function metricsOf(root, folder, rels) {
  let source_lines = 0;
  let test_lines = 0;
  let doc_words = 0;
  let largest = { path: "", lines: 0 };
  let files = 0;
  for (const rel of rels) {
    const kind = classify(rel);
    if (!kind) continue;
    files += 1;
    const lines = lineCount(join(root, rel));
    if (lines > largest.lines) largest = { path: rel, lines };
    if (kind === "doc") doc_words += wordCount(join(root, rel));
    else if (kind === "test") test_lines += lines;
    else source_lines += lines;
  }
  return packFolder(folder, { files, source_lines, test_lines, doc_words, largest });
}

function packFolder(folder, parts) {
  return {
    folder: folder || ".",
    files: parts.files,
    source_lines: parts.source_lines,
    test_lines: parts.test_lines,
    test_ratio: ratioOf(parts.test_lines, parts.source_lines),
    doc_words: parts.doc_words,
    largest_file: parts.largest.path,
    largest_lines: parts.largest.lines,
    total_lines: parts.source_lines + parts.test_lines,
    script_folder: isScriptFolder(folder),
  };
}

function classify(rel) {
  if (DOC_EXT.test(rel)) return "doc";
  if (!CODE_EXT.test(rel)) return "";
  if (isTestPath(rel)) return "test";
  return "source";
}

function isTestPath(rel) {
  if (TEST_NAME.test(rel)) return true;
  return rel.split("/").includes("tests");
}

function isScriptFolder(folder) {
  return folder.split("/").includes("scripts");
}

function ratioOf(testLines, sourceLines) {
  if (sourceLines <= 0) return testLines > 0 ? 1 : 0;
  return Number((testLines / sourceLines).toFixed(RATIO_DIGITS));
}

function rankFolders(rows) {
  return rows.slice().sort((a, b) => b.total_lines - a.total_lines || a.folder.localeCompare(b.folder));
}

function repoTotals(root, files) {
  let lines = 0;
  let words = 0;
  let source_lines = 0;
  let test_lines = 0;
  let doc_words = 0;
  for (const rel of files) {
    const kind = classify(rel);
    const path = join(root, rel);
    const count = kind === "doc" ? 0 : lineCount(path);
    const doc = kind === "doc" ? wordCount(path) : 0;
    words += kind === "doc" ? doc : wordCount(path);
    lines += count;
    doc_words += doc;
    if (kind === "source") source_lines += count;
    if (kind === "test") test_lines += count;
  }
  return { lines, words, source_lines, test_lines, doc_words, files: files.length };
}

function metricDelta(prior, current) {
  const old = prior || 0;
  const next = current || 0;
  return { prior: old, current: next, removed: old - next };
}

function emptyTotals() {
  return { lines: 0, words: 0, source_lines: 0, test_lines: 0, doc_words: 0, files: 0 };
}

function lineCount(path) {
  try {
    const text = readFileSync(path, "utf8");
    if (text.includes("\0") || !text) return 0;
    return text.split(/\n/).length;
  } catch {
    return 0;
  }
}

function wordCount(path) {
  try {
    const text = readFileSync(path, "utf8");
    if (text.includes("\0")) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  } catch {
    return 0;
  }
}
