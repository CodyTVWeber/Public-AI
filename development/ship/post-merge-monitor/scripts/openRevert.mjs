#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { MONITOR_REVERT_LABEL } from "./config.mjs";

export function createRevertPrWithGh(input) {
  const sha = String(input.sha);
  const branch = `monitor-revert/${sha.slice(0, 7)}`;
  const repo = input.repo;
  const base = input.base || "main";
  runGit(["fetch", "origin", base]);
  runGit(["checkout", "-B", branch, `origin/${base}`]);
  revertCommit(sha);
  runGit(["push", "-u", "origin", `HEAD:refs/heads/${branch}`]);
  ensureLabel(repo);
  const url = createPr({ repo, branch, base, title: input.title, body: input.body });
  return { url, number: 0, branch, label: MONITOR_REVERT_LABEL };
}

function revertCommit(sha) {
  const parents = runGit(["rev-list", "--parents", "-n", "1", sha]).trim().split(/\s+/);
  if (parents.length > 2) {
    runGit(["revert", "-m", "1", sha, "--no-edit"]);
    return;
  }
  runGit(["revert", sha, "--no-edit"]);
}

function ensureLabel(repo) {
  try {
    runGh(labelCreateArgs(repo));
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

function createPr({ repo, branch, base, title, body }) {
  return runGh([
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
