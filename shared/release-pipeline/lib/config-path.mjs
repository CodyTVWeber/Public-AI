import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

export function configPath(root) {
  const override = committedOverride(root);
  if (override) return join(root, override);
  return join(root, DEFAULT_NAME);
}

function committedOverride(root) {
  const file = join(root, OVERRIDE_NAME);
  if (!existsSync(file)) return "";
  if (!isCommitted(root, OVERRIDE_NAME)) {
    throw new Error(`${OVERRIDE_NAME} must be a committed setting`);
  }
  const rel = readFileSync(file, "utf8").trim();
  if (!rel || rel.includes("..") || rel.startsWith("/")) {
    throw new Error(`${OVERRIDE_NAME} must name a relative path inside the repo`);
  }
  return rel;
}

function isCommitted(root, rel) {
  const result = spawnSync("git", ["-C", root, "ls-files", "--error-unmatch", rel], {
    encoding: "utf8",
  });
  return result.status === 0;
}

const DEFAULT_NAME = "release-pipeline.json";
const OVERRIDE_NAME = "release-pipeline.path";
