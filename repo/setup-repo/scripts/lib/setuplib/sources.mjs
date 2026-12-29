import path from "node:path";
import { fileURLToPath } from "node:url";
import { gitOut, isDir, isFile, realpath } from "./util.mjs";

export const SKILL_DIR = realpath(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", ".."));
const UNKNOWN_SHA = "unknown";
const PACK_DIR = path.join(SKILL_DIR, "..", "..");
const RULE_HOMES = ["shared", path.join("repo", "guard"), "rules"];
const RETIRED_RULE_COPY = /^(?:repo\/setup-repo\/)?assets\/rules\//;

export function findPublicRoot() {
  const root = realpath(path.join(SKILL_DIR, "..", ".."));
  const marker = path.join(root, "repo", "check-privacy.sh");
  return isDir(path.join(root, "repo", "ai-risk")) && isFile(marker) ? root : null;
}

export function sourceRoot() {
  return findPublicRoot() || SKILL_DIR;
}

export function ruleSource(name) {
  return RULE_HOMES.map((home) => path.join(PACK_DIR, home, name)).find(isFile) || null;
}

export function currentSource(base, source) {
  const recorded = path.join(base, source);
  if (!RETIRED_RULE_COPY.test(source)) return recorded;
  return ruleSource(source.replace(RETIRED_RULE_COPY, "")) || recorded;
}

export function sourceSha(root) {
  const out = gitOut(root, "rev-parse", "HEAD").trim();
  return out || UNKNOWN_SHA;
}
