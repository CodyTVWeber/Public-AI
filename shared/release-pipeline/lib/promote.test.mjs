import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { promote } from "./promote.mjs";
import { applyDefaults } from "./defaults.mjs";
import { gitOut } from "./git-run.mjs";

test("plan-only promote leaves staging unchanged", () => {
  const root = seedRepo();
  const before = gitOut(root, ["rev-parse", "staging"]);
  const result = promote({ root, config: applyDefaults({}), commit: "HEAD", execute: false });
  assert.equal(result.ok, true);
  assert.equal(result.plan, true);
  assert.equal(gitOut(root, ["rev-parse", "staging"]), before);
});

test("execute merges commit into staging", () => {
  const root = seedRepo();
  writeFileSync(join(root, "app.txt"), "two\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "two"]);
  const result = promote({ root, config: applyDefaults({}), commit: "HEAD", execute: true });
  assert.equal(result.ok, true);
  assert.equal(gitOut(root, ["rev-parse", "staging"]), gitOut(root, ["rev-parse", "HEAD"]));
});

test("conflict stops and leaves staging", () => {
  const root = seedRepo();
  git(root, ["checkout", "staging"]);
  writeFileSync(join(root, "app.txt"), "staging\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "staging"]);
  const stagingHead = gitOut(root, ["rev-parse", "HEAD"]);
  git(root, ["checkout", "main"]);
  writeFileSync(join(root, "app.txt"), "main\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "main"]);
  const result = promote({ root, config: applyDefaults({}), commit: "HEAD", execute: true });
  assert.equal(result.ok, false);
  assert.match(result.reason, /conflict/);
  assert.equal(gitOut(root, ["rev-parse", "staging"]), stagingHead);
});

function seedRepo() {
  const root = mkdtempSync(join(tmpdir(), "rp-prom-"));
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["config", "user.name", "dev"]);
  git(root, ["config", "user.email", "t@t"]);
  writeFileSync(join(root, "app.txt"), "one\n");
  git(root, ["add", "app.txt"]);
  git(root, ["commit", "-qm", "one"]);
  git(root, ["branch", "staging"]);
  return root;
}

function git(root, args) {
  const ran = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
}
