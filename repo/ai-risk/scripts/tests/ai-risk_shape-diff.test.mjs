import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { globMatch, hasImporters, isAddedSource, readDiff } from "../ai-risk_shape-diff.mjs";

test("star star glob matches nested and root paths", () => {
  assert.equal(globMatch("**/.github/**", ".github/workflows/ci.yml"), true);
  assert.equal(globMatch("**/.github/**", "pkg/.github/workflows/ci.yml"), true);
  assert.equal(globMatch("**/.github/**", "src/app.ts"), false);
  assert.equal(globMatch("*.sql", "001.sql"), true);
});

test("readDiff sees tracked untracked and missing files", () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/app.ts"), "export const n = 2;\n");
  const tracked = readDiff({ root: repo, base: "HEAD", path: "src/app.ts" });
  assert.match(tracked.text, /n = 2/);
  writeFileSync(join(repo, "src/fresh.ts"), "export const fresh = 1;\n");
  const untracked = readDiff({ root: repo, path: "src/fresh.ts" });
  assert.equal(untracked.untracked, true);
  const missing = readDiff({ root: repo, path: "src/missing.ts" });
  assert.equal(missing.deleted, true);
  const clean = readDiff({ root: repo, path: "README.md" });
  assert.equal(clean.text, "");
  rmSync(repo, { recursive: true, force: true });
});

test("importers and added source detection", () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/fresh.ts"), "export const fresh = 1;\n");
  git(repo, ["add", "src/fresh.ts"]);
  git(repo, ["commit", "-q", "-m", "fresh"]);
  assert.equal(hasImporters({ root: repo, path: "src/fresh.ts" }), false);
  writeFileSync(join(repo, "src/use.ts"), "import './fresh.ts';\n");
  git(repo, ["add", "src/use.ts"]);
  git(repo, ["commit", "-q", "-m", "use"]);
  assert.equal(hasImporters({ root: repo, path: "src/fresh.ts" }), true);
  assert.equal(isAddedSource({ path: "src/fresh.ts", untracked: true, text: "" }), true);
  assert.equal(isAddedSource({ path: "README.md", untracked: true, text: "" }), false);
  rmSync(repo, { recursive: true, force: true });
});

function seedRepo() {
  const repo = mkdtempSync(join(tmpdir(), "diff-"));
  git(repo, ["init", "-q"]);
  git(repo, ["config", "user.email", "tester.example"]);
  git(repo, ["config", "user.name", "tester"]);
  git(repo, ["config", "commit.gpgsign", "false"]);
  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(join(repo, "README.md"), "seed\n");
  writeFileSync(join(repo, "src/app.ts"), "export const n = 1;\n");
  git(repo, ["add", "."]);
  git(repo, ["commit", "-q", "-m", "base"]);
  return repo;
}

function git(repo, args) {
  const run = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
}
