#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { MONITOR_REVERT_LABEL } from "./config.mjs";

export const REVERT_BOT_NAME = "github-actions[bot]";
export const REVERT_BOT_EMAIL = "41898282+github-actions[bot]@users.noreply.github.com";

export function createRevertPrWithGh(input) {
  const sha = String(input.sha);
  const branch = `monitor-revert/${sha.slice(0, 7)}`;
  const repo = input.repo;
  const base = input.base || "main";
  const run = input.runGit || runGit;
  const gh = input.runGh || runGh;
  run(["fetch", "origin", base]);
  run(["checkout", "-B", branch, `origin/${base}`]);
  revertCommit(sha, run);
  if (input.dryRun) {
    return { url: "", number: 0, branch, label: MONITOR_REVERT_LABEL, dryRun: true };
  }
  run(["push", "-u", "origin", `HEAD:refs/heads/${branch}`]);
  ensureLabel(repo, gh);
  const url = createPr({ repo, branch, base, title: input.title, body: input.body, runGh: gh });
  return { url, number: 0, branch, label: MONITOR_REVERT_LABEL };
}

export function revertCommit(sha, run = runGit) {
  ensureGitAuthor(run);
  const parents = run(["rev-list", "--parents", "-n", "1", sha]).trim().split(/\s+/);
  if (parents.length > 2) {
    run(["revert", "-m", "1", sha, "--no-edit"]);
    return;
  }
  run(["revert", sha, "--no-edit"]);
}

export function ensureGitAuthor(run = runGit) {
  run(["config", "user.name", REVERT_BOT_NAME]);
  run(["config", "user.email", REVERT_BOT_EMAIL]);
}

function ensureLabel(repo, runGhImpl) {
  try {
    runGhImpl(labelCreateArgs(repo));
  } catch {
    return false;
  }
  return true;
}

function labelCreateArgs(repo) {
  return [
    "label",
    "create",
    MONITOR_REVERT_LABEL,
    "--repo",
    repo,
    "--description",
    "Opened by post-merge monitor; never auto-merge",
    "--color",
    "B60205",
    "--force",
  ];
}

function createPr({ repo, branch, base, title, body, runGh: runGhImpl }) {
  return runGhImpl([
    "pr",
    "create",
    "--repo",
    repo,
    "--base",
    base,
    "--head",
    branch,
    "--title",
    title,
    "--body",
    body,
    "--label",
    MONITOR_REVERT_LABEL,
  ]).trim();
}

function runGit(args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

function runGh(args) {
  return execFileSync("gh", args, { encoding: "utf8", env: process.env });
}
