#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadRestrictions } from "./restriction-load.mjs";
import { isRatchetCode, raiseTier, restrictionFileTier } from "./restriction-match.mjs";

function mutateReportWithRestrictions(report) {
  const root = gitRoot() || process.cwd();
  const restrictions = loadRestrictions(root).filter((item) => item.errors.length === 0);
  const mutated = mutatedRestrictions(root);
  report.reasons = report.reasons.map((row) => foldRow({ row, items: restrictions, mutatedNames: mutated }));
  report.tier = highest(report.reasons);
  report.approver = approverFor(report.policy, report.tier);
  return report;
}

function foldRow(input) {
  const row = input.row;
  const fileTier = restrictionFileTier(row.path, input.mutatedNames.has(baseName(row.path)));
  if (fileTier) return { path: row.path, tier: fileTier.tier, why: fileTier.why };
  if (isRatchetCode(row.path)) return { path: row.path, tier: TIER_HIGH, why: "classifier or ratchet code" };
  const raised = raiseTier({ pathName: row.path, tier: row.tier, restrictions: input.items });
  if (!raised.why) return row;
  return { path: row.path, tier: raised.tier, why: raised.why };
}

function mutatedRestrictions(rootDir) {
  const names = new Set();
  const base = mergeBase(rootDir);
  if (!base) return names;
  const out = spawnSync("git", ["-C", rootDir, "diff", "--name-status", base, "--", ".ai/risk/restrictions"], { encoding: "utf8" });
  for (const line of out.stdout.split("\n")) {
    const status = line.slice(0, 1);
    const rel = line.split("\t").pop();
    if ((status === "M" || status === "D" || status === "R") && rel) names.add(path.basename(rel));
  }
  return names;
}

function highest(rows) {
  let top = TIER_LOW;
  for (const row of rows) {
    if (row.tier === TIER_HIGH) return TIER_HIGH;
    if (row.tier === TIER_MEDIUM) top = TIER_MEDIUM;
  }
  return rows.length ? top : TIER_LOW;
}

function approverFor(policy, tier) {
  const profile = policy && policy.profile ? policy.profile : "conservative";
  const auto = policy && policy.auto_merge_low === true;
  if (profile === "yolo") return "none: the agent merges";
  if (profile === PROFILE_BALANCED && tier === TIER_LOW) {
    return auto ? "a person merges, or an agent when every low-tier auto-merge condition holds" : "a person merges";
  }
  if (profile === PROFILE_BALANCED && tier === TIER_MEDIUM) return "a second person (maintainer, not the author) approves; then that person's agent may merge";
  if (profile === PROFILE_BALANCED) return "designated owner only, in a local session with the owner present";
  if (tier === TIER_HIGH) return "one approval minimum, a second is the norm; written rollback note; a person merges";
  return "one approval from a person who is not the author; a person merges";
}

function gitRoot() {
  const out = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  return out.status === 0 ? out.stdout.trim() : "";
}

function mergeBase(rootDir) {
  if (process.env.RESTRICTION_DIFF_BASE) return process.env.RESTRICTION_DIFF_BASE;
  for (const ref of ["origin/main", "main", "master"]) {
    const out = spawnSync("git", ["-C", rootDir, "merge-base", ref, "HEAD"], { encoding: "utf8" });
    if (out.status === 0) return out.stdout.trim();
  }
  return spawnSync("git", ["-C", rootDir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
}

function baseName(rel) {
  return path.basename(rel);
}

const TIER_LOW = "low";
const TIER_MEDIUM = "medium";
const TIER_HIGH = "high";
const PROFILE_BALANCED = "balanced";

const report = mutateReportWithRestrictions(JSON.parse(readFileSync(0, "utf8")));
process.stdout.write(JSON.stringify(report) + "\n");
