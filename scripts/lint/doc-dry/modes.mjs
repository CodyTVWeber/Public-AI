import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { DOC_EXT, UsageError, git, gitRoot } from "./common.mjs";
import { keepDoc, loadConfig } from "./config.mjs";
import { findViolations } from "./detect.mjs";
import { changedLines, expandPaths, listRepoDocs, loadDocs } from "./files.mjs";
import { selectFocused } from "./select.mjs";

const CACHED = ["--cached"];
const AGAINST_HEAD = ["HEAD"];

export function runPaths(opts) {
  const config = loadConfig(resolve(startDir(opts.paths)), opts);
  const files = opts.paths.length ? expandPaths(opts.paths) : listRepoDocs(gitRoot(resolve(".")) ?? resolve("."));
  const violations = findViolations(loadDocs(files, config), config);
  return { violations: violations.sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line) };
}

export function runStaged(opts) {
  const root = gitRoot(resolve("."));
  if (!root) throw new UsageError("not a git repo");
  const names = git(["diff", "--cached", "--name-only", "--diff-filter=ACM", "-z"], root) ?? "";
  const focus = names.split("\0").filter(Boolean).map((rel) => join(root, rel));
  return runFocused({ root, config: loadConfig(root, opts), focus, diffBase: CACHED });
}

export function runHook() {
  const target = hookTarget();
  const root = target ? gitRoot(dirname(target)) : null;
  if (!root) return { violations: [] };
  return runFocused({ root, config: loadConfig(root, {}), focus: [target], diffBase: AGAINST_HEAD });
}

function startDir(paths) {
  const [first] = paths;
  if (!first) return ".";
  if (!existsSync(first)) throw new UsageError(`no such path: ${first}`);
  return statSync(first).isDirectory() ? first : dirname(first);
}

function runFocused(job) {
  const focus = job.focus.filter((abs) => keepDoc(abs, job.config));
  if (!focus.length) return { violations: [] };
  const docs = loadDocs(listRepoDocs(job.root), job.config);
  const changed = new Map();
  for (const abs of focus) {
    const doc = docs.find((d) => resolve(job.config.root, d.rel) === abs);
    if (doc) changed.set(doc.shown, changedLines({ root: job.root, abs, diffBase: job.diffBase }));
  }
  return { violations: selectFocused(findViolations(docs, job.config), changed) };
}

function hookTarget() {
  const target = parseHookInput(readStdin())?.tool_input?.file_path;
  return typeof target === "string" && DOC_EXT.test(target) && existsSync(target) ? realpathSync(target) : null;
}

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function parseHookInput(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
