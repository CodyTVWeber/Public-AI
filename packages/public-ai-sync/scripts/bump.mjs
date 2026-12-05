#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  highestReleaseVersion,
  nextSharedVersion,
  versionsFromTagNames,
} from "../../release-version.mjs";
import {
  manifestRels,
  overwriteReleaseVersion,
  readManifests,
} from "../../set-release-version.mjs";

const BUMP_PREFIX = "chore: bump public-ai-sync";
const DRY = "--dry-run";
const ORIGIN = "origin";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

try {
  main(process.argv.slice(2));
} catch (err) {
  process.stderr.write(`release: ${err.message}\n`);
  process.exit(1);
}

function main(argv) {
  if (argv.includes(DRY)) printDryRun();
  else applyBump();
}

function applyBump() {
  if (lastSubject().startsWith(BUMP_PREFIX)) {
    process.stdout.write("release: skip bump (already a bump commit)\n");
    emitVersion(currentVersion());
    return;
  }
  configureGit();
  syncMain();
  const version = nextVersion();
  overwriteReleaseVersion(ROOT, version);
  commitTag(version);
  emitVersion(version);
  process.stdout.write(`release: ${version}\n`);
}

function printDryRun() {
  const version = nextVersion();
  process.stdout.write(`release: next version ${version}\n`);
  emitVersion(version);
}

function nextVersion() {
  return nextSharedVersion(versionPool());
}

function currentVersion() {
  return highestReleaseVersion(versionPool());
}

function versionPool() {
  const fromFiles = readManifests(ROOT).map((row) => row.version);
  return [...fromFiles, ...versionsFromTagNames(listTags())];
}

function commitTag(version) {
  git(["add", "--", ...manifestRels()]);
  git(["commit", "-m", `${BUMP_PREFIX} ${version}`]);
  git(["tag", `v${version}`]);
  git(["push", ORIGIN, "HEAD"]);
  git(["push", ORIGIN, `v${version}`]);
}

function configureGit() {
  const actor = process.env.GITHUB_ACTOR || "github-actions";
  git(["config", "user.name", actor]);
  git(["config", "user.email", `${actor}@users.noreply.github.com`]);
}

function syncMain() {
  git(["fetch", ORIGIN, "main"]);
  git(["pull", "--rebase", ORIGIN, "main"]);
}

function listTags() {
  const text = git(["tag", "--list", "v*", "public-ai-sync-v*"]);
  return text ? text.split("\n") : [];
}

function emitVersion(version) {
  const dest = process.env.GITHUB_OUTPUT;
  if (dest) appendFileSync(dest, `version=${version}\n`);
}

function lastSubject() {
  return git(["log", "-1", "--pretty=%s"]);
}

function git(args) {
  const result = spawnSync("git", ["-C", ROOT, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "git failed").trim());
  return result.stdout.trim();
}
