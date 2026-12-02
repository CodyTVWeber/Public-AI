import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { UsageError, git } from "./common.mjs";
import { DEFAULT_IGNORE, keepDoc } from "./config.mjs";
import { analyzeText } from "./text.mjs";

export function expandPaths(paths) {
  const out = paths.flatMap((p) => {
    if (!existsSync(p)) throw new UsageError(`no such path: ${p}`);
    return statSync(p).isDirectory() ? listRepoDocs(resolve(p)) : [resolve(p)];
  });
  return [...new Set(out)];
}

export function listRepoDocs(dir) {
  const tracked = git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], dir);
  if (tracked !== null) return tracked.split("\0").filter(Boolean).map((rel) => join(dir, rel));
  return walk(dir);
}

export function loadDocs(files, config) {
  return files.filter((abs) => keepDoc(abs, config) && isRegularFile(abs)).map((abs) => loadDoc(abs, config.root));
}

export function changedLines(spec) {
  const rel = relative(spec.root, spec.abs);
  const tracked = git(["ls-files", "--cached", "--", rel], spec.root);
  if (!tracked || !tracked.trim()) return null;
  const diff = git(["diff", "-U0", "--no-color", ...spec.diffBase, "--", rel], spec.root);
  return diff === null ? null : addedLines(diff);
}

function isRegularFile(abs) {
  return existsSync(abs) && lstatSync(abs).isFile();
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (DEFAULT_IGNORE.test(`${entry.name}/`)) continue;
    const full = join(dir, entry.name);
    out.push(...(entry.isDirectory() ? walk(full) : [full]));
  }
  return out;
}

function loadDoc(abs, root) {
  const shown = relative(process.cwd(), abs);
  return {
    abs,
    rel: relative(root, abs).split(sep).join("/"),
    shown: shown.startsWith("..") ? abs : shown,
    ...analyzeText(readFileSync(abs, "utf8"), /\.html$/i.test(abs) ? "html" : "md"),
  };
}

function addedLines(diff) {
  const lines = new Set();
  for (const m of diff.matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
    const count = m[2] === undefined ? 1 : Number(m[2]);
    for (let i = 0; i < count; i++) lines.add(Number(m[1]) + i);
  }
  return lines;
}
