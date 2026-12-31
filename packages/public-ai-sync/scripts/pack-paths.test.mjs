import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  PACK_EXCLUDES,
  PACK_PATHS,
  lastReleaseTag,
  packChangedSinceLastTag,
} from "./pack-paths.mjs";

test("pack paths cover default pack trees and packages", () => {
  for (const rel of ["rules", "skills", "AGENTS.md", "shared", "repo", "packages", "PRIVACY.md"]) {
    assert.equal(PACK_PATHS.includes(rel), true, rel);
  }
  assert.equal(PACK_EXCLUDES.includes("packages/public-ai-sync/package.json"), true);
  assert.equal(PACK_EXCLUDES.includes("packages/public-ai-sync/test"), true);
});

test("no pack commit since last tag is unchanged", () => {
  const root = seedTaggedRepo();
  try {
    assert.equal(lastReleaseTag(root), "v1.0.0");
    assert.equal(packChangedSinceLastTag(root), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("pack path commit since last tag is changed", () => {
  const root = seedTaggedRepo();
  try {
    writeRel(root, "shared/rule.md", "next\n");
    commitAll(root, "feat: pack rule");
    assert.equal(packChangedSinceLastTag(root), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("version-file commit since last tag stays unchanged", () => {
  const root = seedTaggedRepo();
  try {
    writeRel(root, "packages/public-ai-sync/package.json", '{"version":"1.0.1"}\n');
    commitAll(root, "chore: bump public-ai-sync 1.0.1");
    assert.equal(packChangedSinceLastTag(root), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("sync test commit since last tag stays unchanged", () => {
  const root = seedTaggedRepo();
  try {
    writeRel(root, "packages/public-ai-sync/test/extra.test.mjs", "export {};\n");
    commitAll(root, "test: extra");
    assert.equal(packChangedSinceLastTag(root), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("missing v tag counts as changed", () => {
  const root = seedRepo();
  try {
    writeRel(root, "README.md", "hi\n");
    commitAll(root, "docs: readme");
    assert.equal(lastReleaseTag(root), "");
    assert.equal(packChangedSinceLastTag(root), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function seedTaggedRepo() {
  const root = seedRepo();
  writeRel(root, "shared/rule.md", "one\n");
  writeRel(root, "packages/public-ai-sync/package.json", '{"version":"1.0.0"}\n');
  commitAll(root, "feat: pack");
  git(root, ["tag", "v1.0.0"]);
  return root;
}

function seedRepo() {
  const root = mkdtempSync(join(tmpdir(), "pack-paths-"));
  git(root, ["init"]);
  git(root, ["config", "user.name", "release"]);
  git(root, ["config", "user.email", "release.example"]);
  return root;
}

function writeRel(root, rel, body) {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

function commitAll(root, message) {
  git(root, ["add", "-A"]);
  git(root, ["commit", "-m", message]);
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || "git failed");
  return result.stdout.trim();
}
