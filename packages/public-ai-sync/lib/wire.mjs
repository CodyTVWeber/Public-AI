import {
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { injectGuardrails, wireVendorPointers } from "./agents-doc.mjs";
import { makeLink } from "./link.mjs";
import { npmScripts } from "./tools.mjs";
import {
  dropOwnedTree,
  hasLstat,
  isOurLink,
  isRealDir,
  pruneMissingChildren,
  pruneStaleOwned,
  writeWired,
} from "./prune.mjs";
import { wireSkillLinks } from "./skill-wire.mjs";
import { isSkillLinkRel } from "./vendors.mjs";

const JSON_INDENT = 2;

export function wireConsumer(cfg, previous = []) {
  const wired = cfg.paths.flatMap((rel) => wirePath({ cfg, rel }));
  const links = [...wired, ...linkNeutralDirs(cfg), ...wireSkillLinks(cfg), ...wireVendorPointers(cfg)];
  injectGuardrails(cfg);
  pruneStaleOwned({ cfg, kept: links, previous });
  writeWired(cfg.target, links);
  injectNpmScripts(cfg.root);
  return links;
}

function linkNeutralDirs(cfg) {
  if (!cfg.paths.includes(cfg.neutralDir)) return [];
  const src = join(cfg.root, cfg.neutralDir);
  if (!isRealDir(src)) return [];
  return cfg.neutralLinks.flatMap((rel) => neutralLink({ dest: join(cfg.root, rel), src, rel }));
}

function neutralLink(job) {
  if (hasLstat(job.dest)) return [];
  makeLink(job.dest, job.src);
  return [job.rel];
}

function wirePath(job) {
  const src = join(job.cfg.target, job.rel);
  if (!hasLstat(src)) {
    dropOwnedTree(join(job.cfg.root, job.rel), job.cfg.target);
    return [];
  }
  if (isMergeRoot(job)) return mergeDir(job);
  return placeLink(job, src);
}

function isMergeRoot(job) {
  return job.cfg.mergeTops.includes(job.rel);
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
  return underMergeTop(state.job) && isRealDir(state.dest) && isRealDir(state.src);
}

function underMergeTop(job) {
  const rel = job.rel;
  return job.cfg.mergeTops.some((top) => rel === top || rel.startsWith(`${top}/`));
}

function linkChildren(state) {
  pruneMissingChildren({
    destDir: state.destDir,
    srcDir: state.srcDir,
    targetRoot: state.cfg.target,
  });
  return readdirSync(state.srcDir).flatMap((name) => childPath(state, name));
}

function childPath(state, name) {
  const rel = join(state.rel, name).replaceAll("\\", "/");
  if (isSkillLinkRel(rel)) return [];
  return wirePath({ cfg: state.cfg, rel });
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
