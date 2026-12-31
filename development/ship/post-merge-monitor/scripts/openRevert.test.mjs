import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  REVERT_BOT_EMAIL,
  REVERT_BOT_NAME,
  createRevertPrWithGh,
  ensureGitAuthor,
  revertCommit,
} from "./openRevert.mjs";

test("ensureGitAuthor sets the Actions bot identity", () => {
  const root = mkdtempSync(join(tmpdir(), "pmm-ident-"));
  try {
    git(root, ["init"]);
    ensureGitAuthor((args) => git(root, args));
    assert.equal(git(root, ["config", "user.name"]).trim(), REVERT_BOT_NAME);
    assert.equal(git(root, ["config", "user.email"]).trim(), REVERT_BOT_EMAIL);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("revertCommit sets identity then reverts in a temp repo", () => {
  const root = mkdtempSync(join(tmpdir(), "pmm-revert-"));
  try {
    const sha = seedRepo(root);
    revertCommit(sha, (args) => git(root, args));
    const log = git(root, ["log", "-1", "--format=%an <%ae> %s"]);
    assert.match(log, /github-actions\[bot\]/);
    assert.match(log, /Revert/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("createRevertPrWithGh dryRun reverts locally and skips push", () => {
  const root = mkdtempSync(join(tmpdir(), "pmm-dry-"));
  try {
    const sha = seedRepo(root);
    const calls = [];
    const result = createRevertPrWithGh({
      sha,
      repo: "example/app",
      base: "main",
      title: "revert",
      body: "body",
      dryRun: true,
      runGit: (args) => {
        calls.push(args[0]);
        if (args[0] === "fetch") return "";
        if (args[0] === "checkout") return "";
        return git(root, args);
      },
      runGh: () => {
        throw new Error("gh must not run in dryRun");
      },
    });
    assert.equal(result.dryRun, true);
    assert.ok(calls.includes("revert"));
    assert.ok(!calls.includes("push"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function seedRepo(root) {
  git(root, ["init"]);
  git(root, ["checkout", "-b", "main"]);
  writeFileSync(join(root, "app.txt"), "one\n");
  git(root, ["add", "app.txt"]);
  git(root, ["-c", `user.name=${REVERT_BOT_NAME}`, "-c", `user.email=${REVERT_BOT_EMAIL}`, "commit", "-m", "base"]);
  writeFileSync(join(root, "app.txt"), "two\n");
  git(root, ["add", "app.txt"]);
  git(root, ["-c", `user.name=${REVERT_BOT_NAME}`, "-c", `user.email=${REVERT_BOT_EMAIL}`, "commit", "-m", "bad"]);
  return git(root, ["rev-parse", "HEAD"]).trim();
}

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}
