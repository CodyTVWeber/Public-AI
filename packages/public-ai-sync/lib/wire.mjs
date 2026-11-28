import {
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { npmScripts } from "./tools.mjs";
import {
  MERGE_TOPS,
  dropOwnedTree,
  hasLstat,
  isOurLink,
  isRealDir,
  pruneMissingChildren,
  pruneStaleOwned,
  writeWired,
} from "./prune.mjs";

const JSON_INDENT = 2;

export function wireConsumer(cfg, previous = []) {
  const links = cfg.paths.flatMap((rel) => wirePath({ cfg, rel }));
  pruneStaleOwned({ cfg, kept: links, previous });
  writeWired(cfg.target, links);
  injectNpmScripts(cfg.root);
  return links;
}

function wirePath(job) {
  const src = join(job.cfg.target, job.rel);
  if (!hasLstat(src)) {
    dropOwnedTree(join(job.cfg.root, job.rel), job.cfg.target);
    return [];
  }
  if (isMergeRoot(job.rel)) return mergeDir(job);
  return placeLink(job, src);
}

function isMergeRoot(rel) {
  return MERGE_TOPS.includes(rel);
}

function mergeDir(job) {
  const srcDir = join(job.cfg.target, job.rel);
  const destDir = join(job.cfg.root, job.rel);
  prepareMergeDest(destDir, job.cfg.target);
  if (!isRealDir(destDir)) return [];
  return linkChildren({ cfg: job.cfg, rel: job.rel, srcDir, destDir });
}

function prepareMergeDest(destDir, targetRoot) {
  if (isOurLink(destDir, targetRoot)) unlinkSync(destDir);
  if (!hasLstat(destDir)) mkdirSync(destDir, { recursive: true });
}

function placeLink(job, src) {
  const dest = join(job.cfg.root, job.rel);
  if (hasLstat(dest)) return refreshOrSkip({ job, src, dest });
  makeLink(dest, src);
  return [job.rel];
}

function refreshOrSkip(state) {
  if (isOurLink(state.dest, state.job.cfg.target)) {
    unlinkSync(state.dest);
    makeLink(state.dest, state.src);
    return [state.job.rel];
  }
  if (!canMerge(state)) return [];
  return linkChildren({
    cfg: state.job.cfg,
    rel: state.job.rel,
    srcDir: state.src,
    destDir: state.dest,
  });
}

function canMerge(state) {
  return underMergeTop(state.job.rel) && isRealDir(state.dest) && isRealDir(state.src);
}

function underMergeTop(rel) {
  return MERGE_TOPS.some((top) => rel === top || rel.startsWith(`${top}/`));
}

function linkChildren(state) {
  pruneMissingChildren({
    destDir: state.destDir,
    srcDir: state.srcDir,
    targetRoot: state.cfg.target,
  });
  return readdirSync(state.srcDir).flatMap((name) =>
    wirePath({ cfg: state.cfg, rel: join(state.rel, name) }),
  );
}

function makeLink(dest, src) {
  mkdirSync(dirname(dest), { recursive: true });
  symlinkSync(relative(dirname(dest), src), dest);
}

function injectNpmScripts(root) {
  const file = join(root, "package.json");
  const pkg = readJsonOrNull(file);
  if (!pkg) return false;
  const next = nextScripts(pkg.scripts);
  if (!next) return false;
  pkg.scripts = next;
  writeFileSync(file, `${JSON.stringify(pkg, null, JSON_INDENT)}\n`);
  return true;
}

function nextScripts(current) {
  const scripts = isPlainObject(current) ? { ...current } : {};
  let changed = false;
  for (const [name, cmd] of Object.entries(npmScripts())) {
    if (scripts[name]) continue;
    scripts[name] = cmd;
    changed = true;
  }
  return changed ? scripts : null;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readJsonOrNull(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    return invalidJson(err);
  }
}

function invalidJson(_err) {
  return null;
}
