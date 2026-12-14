import { existsSync, mkdirSync, mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { SyncError } from "./errors.mjs";
import { copyTree, listFiles, materializeSkillFiles, rmIfExists } from "./fs-util.mjs";
import { projectMissingPath } from "./project.mjs";
import { replaceTarget } from "./replace-target.mjs";
import { SKILL_LINK_ROOTS } from "./vendors.mjs";

const CLONE_DEPTH = "1";
const CHECKOUT_PREFIX = "public-ai-sync-";

export function cloneCheckout({ source, ref, dest }) {
  const parent = mkdtempSync(join(tmpdir(), CHECKOUT_PREFIX));
  try {
    const gitDir = join(parent, "git");
    cloneGit({ source, ref, dest: gitDir });
    replaceTarget(gitDir, dest);
  } finally {
    rmIfExists(parent);
  }
}

export function materializeSource(job) {
  rmIfExists(job.staging);
  mkdirSync(job.staging, { recursive: true });
  fillStaging(job);
  assertNonEmpty(job.staging);
}

function fillStaging(job) {
  if (isLocalDir(job.cfg.source)) {
    copyListedPaths({ from: job.cfg.source, to: job.staging, paths: job.cfg.paths, vendors: job.cfg.vendors });
  } else {
    rmIfExists(job.gitDir);
    cloneGit({ source: job.cfg.source, ref: job.cfg.ref, dest: job.gitDir });
    copyListedPaths({ from: job.gitDir, to: job.staging, paths: job.cfg.paths, vendors: job.cfg.vendors });
  }
  stripSkillLinkRoots(job.staging);
  materializeSkillFiles(job.staging);
}

function isLocalDir(source) {
  try {
    return existsSync(source) && statSync(source).isDirectory();
  } catch {
    return false;
  }
}

function cloneGit(spec) {
  const result = spawnSync(
    "git",
    ["clone", "--depth", CLONE_DEPTH, "--branch", spec.ref, "--", spec.source, spec.dest],
    { encoding: "utf8", env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
  );
  if (result.status !== 0) throw new SyncError(cloneMessage(result, spec.source));
}

function cloneMessage(result, source) {
  const detail = (result.stderr || result.stdout || "git clone failed").trim().split("\n")[0];
  return `public-ai-sync: failed to fetch ${source}: ${detail}`;
}

function copyListedPaths(spec) {
  mkdirSync(spec.to, { recursive: true });
  for (const rel of spec.paths) copyOnePath({ from: spec.from, to: spec.to, rel, vendors: spec.vendors });
}

function copyOnePath(spec) {
  const src = join(spec.from, spec.rel);
  const dest = join(spec.to, spec.rel);
  if (existsSync(src)) {
    copyTree(src, dest);
    return;
  }
  projectMissingPath(spec);
}

function stripSkillLinkRoots(staging) {
  for (const rel of SKILL_LINK_ROOTS) rmIfExists(join(staging, rel));
}

function assertNonEmpty(dir) {
  if (listFiles(dir).length === 0) {
    throw new SyncError("public-ai-sync: source has no files in the configured paths; left the target folder unchanged");
  }
}
