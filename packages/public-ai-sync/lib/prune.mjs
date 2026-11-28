import { existsSync, lstatSync, readdirSync, readlinkSync, unlinkSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { DEFAULT_PATHS, canonicalRel } from "./config.mjs";

export const MERGE_TOP = "scripts";
const SKIP_NAMES = new Set(["node_modules", ".git", ".public-ai"]);

export function pruneMissingChildren(job) {
  for (const name of readdirSync(job.destDir)) {
    if (existsSync(join(job.srcDir, name))) continue;
    dropOwnedTree(join(job.destDir, name), job.targetRoot);
  }
}

export function dropOwnedTree(dest, targetRoot) {
  if (ourLink(dest, targetRoot)) {
    unlinkSync(dest);
    return;
  }
  if (!realDir(dest) || skipName(basename(dest))) return;
  for (const name of readdirSync(dest)) dropOwnedChild({ dest, name, targetRoot });
}

export function pruneStaleOwned(cfg, kept) {
  const keptSet = new Set(kept.map(normalizeRel));
  for (const rel of staleCandidates(cfg)) {
    if (keptSet.has(normalizeRel(rel))) continue;
    dropStaleLink(join(cfg.root, rel), cfg.target);
  }
}

export function isOurLink(dest, targetRoot) {
  return ourLink(dest, targetRoot);
}

export function isRealDir(path) {
  return realDir(path);
}

export function hasLstat(path) {
  return lstatExists(path);
}

function dropOwnedChild(job) {
  if (skipName(job.name)) return;
  dropStaleLink(join(job.dest, job.name), job.targetRoot);
}

function staleCandidates(cfg) {
  const state = { seen: new Set(), out: [] };
  for (const rel of candidateRels(cfg)) addSeenRel(state, rel);
  return state.out;
}

function candidateRels(cfg) {
  return [
    ...DEFAULT_PATHS,
    ...cfg.paths,
    ...rootLinkRels(cfg),
    ...scriptOwnedRels(cfg.root),
  ];
}

function rootLinkRels(cfg) {
  if (!realDir(cfg.root)) return [];
  return readdirSync(cfg.root).flatMap((name) => ownedRootRel(cfg, name));
}

function ownedRootRel(cfg, name) {
  if (skipName(name)) return [];
  if (!ourLink(join(cfg.root, name), cfg.target)) return [];
  return [name];
}

function scriptOwnedRels(root) {
  const dir = join(root, MERGE_TOP);
  if (!realDir(dir)) return [];
  return readdirSync(dir).flatMap((name) => nestedScriptRels(root, name));
}

function nestedScriptRels(root, name) {
  if (skipName(name)) return [];
  const rel = join(MERGE_TOP, name);
  const dest = join(root, rel);
  if (!realDir(dest)) return [rel];
  return [rel, ...readdirSync(dest).flatMap((child) => nestedChildRel(rel, child))];
}

function nestedChildRel(parent, name) {
  if (skipName(name)) return [];
  return [join(parent, name)];
}

function addSeenRel(state, rel) {
  const key = normalizeRel(rel);
  if (!key || state.seen.has(key)) return;
  state.seen.add(key);
  state.out.push(key);
}

function dropStaleLink(dest, targetRoot) {
  if (ourLink(dest, targetRoot)) unlinkSync(dest);
}

function skipName(name) {
  return SKIP_NAMES.has(name);
}

function normalizeRel(rel) {
  return canonicalRel(rel) || String(rel).replaceAll("\\", "/");
}

function ourLink(dest, targetRoot) {
  try {
    return linkResolvesInto(dest, targetRoot);
  } catch (err) {
    return missingPath(err);
  }
}

function realDir(path) {
  try {
    return lstatSync(path).isDirectory();
  } catch (err) {
    return missingPath(err);
  }
}

function lstatExists(path) {
  try {
    return Boolean(lstatSync(path));
  } catch (err) {
    return missingPath(err);
  }
}

function linkResolvesInto(dest, targetRoot) {
  if (!lstatSync(dest).isSymbolicLink()) return false;
  const rel = relative(resolve(targetRoot), resolve(dirname(dest), readlinkSync(dest)));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function missingPath(_err) {
  return false;
}
