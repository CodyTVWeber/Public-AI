import { spawnSync } from "node:child_process";
import { hasImporters } from "./ai-risk_shape-diff.mjs";

const CONTRACT_TRAILER = /^Graceful-Step:\s*contract\b/im;
const CONTENT_PLUS = /^\+[^+]/;
const CONTENT_MINUS = /^-[^-]/;
const DIFF_META = /^(diff |index |new file|deleted file|--- |\+\+\+ |@@ )/;
const REMOVED_NAME = /\b(?:function|class|const|let|var|export\s+(?:async\s+)?function)\s+([A-Za-z_][\w]*)/;

export function hasContractDeclare(text) {
  return CONTRACT_TRAILER.test(String(text || ""));
}

export function changeIsDeletionOnly(snaps) {
  const live = snaps.filter((row) => row.diff && String(row.diff.text || "").trim());
  if (live.length === 0) return false;
  return live.every((row) => isDeletionOnlyDiff(row.diff.text));
}

export function contractShape(ctx) {
  if (!ctx.contractOk) return null;
  if (!isDeletionOnlyDiff(ctx.text)) return null;
  if (ctx.hasRemainingRefs) return null;
  return { tier: "low", why: "graceful contract removal" };
}

export function remainingRefs(ctx) {
  if (ctx.deleted) return hasImporters(ctx);
  return removedNames(ctx.text).some((name) => nameHits(ctx, name));
}

export function isDeletionOnlyDiff(text) {
  const lines = String(text || "").split("\n");
  let sawMinus = false;
  for (const line of lines) {
    if (DIFF_META.test(line)) continue;
    if (CONTENT_PLUS.test(line)) return false;
    if (CONTENT_MINUS.test(line) || line === "-") sawMinus = true;
  }
  return sawMinus || /deleted file/i.test(text);
}

function removedNames(text) {
  const names = [];
  for (const line of String(text || "").split("\n")) {
    if (!CONTENT_MINUS.test(line) || DIFF_META.test(line)) continue;
    const hit = line.match(REMOVED_NAME);
    if (hit) names.push(hit[1]);
  }
  return [...new Set(names)];
}

function nameHits(ctx, name) {
  const hit = spawnSync("git", ["--no-pager", "grep", "-l", "-F", name, "--", ":!node_modules"], {
    cwd: ctx.root,
    encoding: "utf8",
  });
  return otherPaths(hit.stdout, ctx.path).length > 0;
}

function otherPaths(stdout, path) {
  return listed(stdout).filter((row) => row !== path);
}

function listed(stdout) {
  return String(stdout || "").split("\n").filter(Boolean);
}
