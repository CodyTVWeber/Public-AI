import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

export function gitRoot(cwd = process.cwd()) {
  const ran = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" });
  if (ran.status !== 0) return "";
  return ran.stdout.trim();
}

export function gitFiles(root) {
  const ran = spawnSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8" });
  if (ran.status !== 0) return [];
  return ran.stdout.split("\0").filter(Boolean);
}

export function walkFiles(dir, acc = []) {
  for (const entry of listDir(dir)) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

export function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

export function exists(path) {
  return existsSync(path);
}

export function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

export function isDir(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

export function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function resolveLink(path) {
  try {
    return realpathSync(path);
  } catch {
    return "";
  }
}

export function linkTarget(path) {
  try {
    return readlinkSync(path);
  } catch {
    return "";
  }
}

export function relOf(root, path) {
  return relative(root, path).split("\\").join("/");
}

export function absOf(root, rel) {
  return resolve(root, rel);
}

export function listDir(path) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}

export function parentDir(path) {
  return dirname(path);
}

export function joinPath(...parts) {
  return join(...parts);
}
