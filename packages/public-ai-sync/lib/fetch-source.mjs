import { existsSync, mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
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
const COMMIT_REF = /^[0-9a-f]{7,40}$/i;
const SYNC_STAMP = "SYNC_COMMIT";

export function cloneCheckout({ source, ref, dest }) {
  assertRef(ref);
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
  assertRef(job.cfg.ref);
  rmIfExists(job.staging);
  mkdirSync(job.staging, { recursive: true });
  fillStaging(job);
  assertNonEmpty(job.staging);
  writeSyncCommit(job);
}

function fillStaging(job) {
  if (useLocalCopy(job.cfg.source)) {
    copyListedPaths({ from: job.cfg.source, to: job.staging, paths: job.cfg.paths, vendors: job.cfg.vendors });
  } else {
    rmIfExists(job.gitDir);
    cloneGit({ source: job.cfg.source, ref: job.cfg.ref, dest: job.gitDir });
    copyListedPaths({ from: job.gitDir, to: job.staging, paths: job.cfg.paths, vendors: job.cfg.vendors });
  }
  stripSkillLinkRoots(job.staging);
  materializeSkillFiles(job.staging);
}

function useLocalCopy(source) {
  return isLocalDir(source) && !isGitDir(source);
}

function isLocalDir(source) {
  try {
    return existsSync(source) && statSync(source).isDirectory();
  } catch {
    return false;
  }
}

function isGitDir(source) {
  return existsSync(join(source, ".git"));
}

function cloneGit(spec) {
  assertRef(spec.ref);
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

function writeSyncCommit(job) {
  const commit = syncedCommit(job);
  if (!commit) return;
  writeFileSync(join(job.staging, SYNC_STAMP), `${commit}\n`);
}

function syncedCommit(job) {
  if (existsSync(job.gitDir)) return gitHead(job.gitDir);
  return "";
}

function gitHead(dir) {
  const result = spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

function assertRef(ref) {
  if (!COMMIT_REF.test(String(ref || ""))) return;
  throw new SyncError("public-ai-sync: ref must be a tag or branch name, not a bare commit id");
}

function assertNonEmpty(dir) {
  if (listFiles(dir).length === 0) {
    throw new SyncError("public-ai-sync: source has no files in the configured paths; left the target folder unchanged");
  }
}
