import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { canonicalRel } from "./config.mjs";
import { SKILL_LINK_ROOTS } from "./vendors.mjs";

const SKIP_NAMES = new Set(["node_modules", ".git", ".public-ai"]);
const WIRED_NAME = ".wired";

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

export function pruneStaleOwned(job) {
  const keptSet = new Set(job.kept.map(normalizeRel));
  for (const rel of staleCandidates(job)) {
    if (keptSet.has(normalizeRel(rel))) continue;
    dropStaleOwnedPath(job, rel);
  }
}

export function readWired(target) {
  try {
    return parseWired(readFileSync(join(target, WIRED_NAME), "utf8"));
  } catch (err) {
    return missingWired(err);
  }
}

export function writeWired(target, rels) {
  const lines = uniqueWired(rels);
  const body = lines.length ? `${lines.join("\n")}\n` : "";
  writeFileSync(join(target, WIRED_NAME), body);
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

function staleCandidates(job) {
  return uniqueWired(candidateRels(job));
}

function candidateRels(job) {
  return [
    ...job.cfg.defaultPaths,
    ...job.cfg.paths,
    ...rootLinkRels(job.cfg),
    ...mergeOwnedRels(job.cfg),
    ...skillOwnedRels(job.cfg),
    ...(job.previous || []),
  ];
}

function parseWired(text) {
  return uniqueWired(text.split(/\r?\n/).map((row) => row.trim()).filter(Boolean));
}

function uniqueWired(rels) {
  const state = { seen: new Set(), out: [] };
  for (const rel of rels) addSeenRel(state, rel);
  return state.out;
}

function missingWired(_err) {
  return [];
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

function mergeOwnedRels(cfg) {
  return cfg.mergeTops.flatMap((top) => ownedRelsUnder(cfg.root, top));
}

function skillOwnedRels(cfg) {
  return SKILL_LINK_ROOTS.flatMap((root) => ownedRelsUnder(cfg.root, root));
}

function ownedRelsUnder(root, top) {
  const dir = join(root, top);
  if (!realDir(dir)) return [];
  return readdirSync(dir).flatMap((name) => nestedMergeRels({ root, top, name }));
}

function nestedMergeRels(job) {
  if (skipName(job.name)) return [];
  const rel = join(job.top, job.name);
  const dest = join(job.root, rel);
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

function dropStaleOwnedPath(job, rel) {
  const dest = join(job.cfg.root, rel);
  const wasNeutral = (job.previous || []).includes(normalizeRel(rel)) && neutralDirRel(job.cfg, rel);
  if (wasNeutral && isSymlink(dest)) {
    unlinkSync(dest);
    return;
  }
  dropStaleLink(dest, job.cfg.target);
}

function neutralDirRel(cfg, rel) {
  return cfg.vendors.some((row) => row.dir === normalizeRel(rel));
}

function isSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch (err) {
    return missingPath(err);
  }
}
