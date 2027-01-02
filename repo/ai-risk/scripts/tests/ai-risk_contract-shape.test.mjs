import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { classifyFiles } from "../ai-risk_classify-shape.mjs";
import {
  hasContractDeclare,
  isDeletionOnlyDiff,
} from "../ai-risk_contract-shape.mjs";

const TRAILER = "Graceful-Step: contract (#100, flag useReplacement)\n";

test("declare detects Graceful-Step contract trailer", () => {
  assert.equal(hasContractDeclare(TRAILER), true);
  assert.equal(hasContractDeclare("Graceful-Step: expand\n"), false);
  assert.equal(hasContractDeclare("no trailer"), false);
});

test("deletion-only rejects mixed additions", () => {
  assert.equal(isDeletionOnlyDiff("deleted file mode 100644\n-export const gone = 1;\n"), true);
  assert.equal(isDeletionOnlyDiff("--- a/x\n+++ b/x\n-old\n+new\n"), false);
});

test("pure deletion with no refs and trailer is low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  git(repo, ["add", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "gone"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "drop\n\n" + TRAILER]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: ["src/gone.ts"],
    declare: TRAILER,
  });
  assert.equal(rows[0].tier, "low");
  assert.match(rows[0].why, /contract/);
  rmSync(repo, { recursive: true, force: true });
});

test("deletion with remaining refs is not low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  writeFileSync(join(repo, "src/use.ts"), "import { gone } from './gone.ts';\n");
  git(repo, ["add", "."]);
  git(repo, ["commit", "-q", "-m", "wire"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "drop\n\n" + TRAILER]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: ["src/gone.ts"],
    declare: TRAILER,
  });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("no trailer is not low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  git(repo, ["add", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "gone"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "drop"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: ["src/gone.ts"],
    declare: "",
  });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("deletion mixed with additions is not low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  git(repo, ["add", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "gone"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  writeFileSync(join(repo, "src/fresh.ts"), "export const fresh = 1;\n");
  git(repo, ["add", "src/fresh.ts"]);
  git(repo, ["commit", "-q", "-m", "mix\n\n" + TRAILER]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: ["src/gone.ts", "src/fresh.ts"],
    declare: TRAILER,
  });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("sql drop stays not low under contract trailer", async () => {
  const repo = seedRepo();
  const migRel = join("db", "migrations", "drop.sql");
  writeFileSync(join(repo, migRel), "DROP TABLE items;\n");
  git(repo, ["add", migRel]);
  git(repo, ["commit", "-q", "-m", "drop\n\n" + TRAILER]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel],
    declare: TRAILER,
  });
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /drop/);
  rmSync(repo, { recursive: true, force: true });
});

test("protected path stays high under contract trailer", async () => {
  const repo = seedRepo();
  mkdirSync(join(repo, ".github/workflows"), { recursive: true });
  writeFileSync(join(repo, ".github/workflows/ci.yml"), "on: push\n");
  git(repo, ["add", ".github/workflows/ci.yml"]);
  git(repo, ["commit", "-q", "-m", "ci"]);
  git(repo, ["rm", "-q", ".github/workflows/ci.yml"]);
  git(repo, ["commit", "-q", "-m", "drop\n\n" + TRAILER]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [".github/workflows/ci.yml"],
    declare: TRAILER,
  });
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /protected/);
  rmSync(repo, { recursive: true, force: true });
});

function seedRepo() {
  const repo = mkdtempSync(join(tmpdir(), "contract-"));
  git(repo, ["init", "-q"]);
  git(repo, ["config", "user.email", "tester.example"]);
  git(repo, ["config", "user.name", "tester"]);
  git(repo, ["config", "commit.gpgsign", "false"]);
  mkdirSync(join(repo, "db", "migrations"), { recursive: true });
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
