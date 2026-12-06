import { execFileSync } from "node:child_process";
import { dependentBasenames } from "./activate-paths.mjs";

const ENCODING = "utf8";
const EXIT_PRECONDITION = 3;
const DEPENDENT_CAP = 30;

export function diffFacts(root, base) {
  requireRepo(root);
  requireBase(root, base);
  const tracked = trackedSet(root);
  const changed = changedFiles(root, base);
  const dependents = dependentFiles({ root, changed, tracked });
  return {
    changed,
    tracked,
    skillDirs: skillDirectories(tracked),
    dependents: dependents.files,
    dependentsCapped: dependents.capped,
  };
}

function dependentFiles(query) {
  const names = dependentBasenames(query.changed);
  if (!names.length) return { files: [], capped: false };
  const found = grepHits({ ...query, names });
  if (found.length > DEPENDENT_CAP) return { files: [], capped: true };
  return { files: found, capped: false };
}

function changedFiles(root, base) {
  const out = gitOutput(root, ["diff", "--name-status", "--find-renames", "--diff-filter=ACMRD", base + "...HEAD"]);
  const files = new Set();
  for (const line of out.split("\n")) addDiffPaths(files, line);
  return [...files];
}

function trackedSet(root) {
  return new Set(gitOutput(root, ["ls-files"]).split("\n").filter(Boolean));
}

function skillDirectories(tracked) {
  const suffix = "/SKILL.md";
  const dirs = [];
  for (const file of tracked) if (file.endsWith(suffix)) dirs.push(file.slice(0, -suffix.length));
  return dirs;
}

function requireRepo(root) {
  try {
    gitOutput(root, ["rev-parse", "--git-dir"]);
  } catch {
    throw precondition("not a git repository");
  }
}

function requireBase(root, base) {
  try {
    gitOutput(root, ["rev-parse", "--verify", "--quiet", base + "^{commit}"]);
  } catch {
    throw precondition("base ref not found: " + base);
  }
}

function grepHits(query) {
  const skip = new Set(query.changed);
  const found = [];
  for (const line of gitGrep(query.root, query.names).split("\n")) {
    if (line && !skip.has(line) && query.tracked.has(line)) found.push(line);
  }
  return found;
}

function addDiffPaths(files, line) {
  if (!line) return;
  for (const part of line.split("\t").slice(1)) if (part) files.add(part);
}

function gitGrep(root, names) {
  const args = ["grep", "-F", "-l", "-I"];
  for (const name of names) args.push("-e", name);
  try {
    return gitOutput(root, args);
  } catch (err) {
    if (err.status === 1) return "";
    throw err;
  }
}

function gitOutput(root, args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: ENCODING, stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    const stderr = err.stderr ? String(err.stderr).trim() : "";
    const wrapped = precondition(stderr || err.message);
    wrapped.status = err.status;
    throw wrapped;
  }
}

function precondition(message) {
  const err = new Error(message);
  err.code = EXIT_PRECONDITION;
  return err;
}
