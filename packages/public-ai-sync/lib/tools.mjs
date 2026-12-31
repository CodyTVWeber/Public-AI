import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { SyncError } from "./errors.mjs";

const NPM_PREFIX = "public-ai:";
const SYNC_BIN = "public-ai-sync";

export const TOOLS = {
  "lint-docs": "shared/lint-docs.sh",
  "lint-explainer": "understand/explain-code/lint-explainer.sh",
  lint: "shared/lint-clean-code.sh",
  "check-languages": "shared/check-languages.sh",
  "check-db-outcome": "shared/check-db-outcome.sh",
  "check-import-cycles": "shared/check-import-cycles.sh",
  "check-complexity": "shared/check-complexity.sh",
  "check-architecture": "shared/check-architecture.sh",
  "check-stability": "shared/check-stability.sh",
  "check-release-age": "shared/check-release-age.sh",
  "check-npm-audit": "shared/check-npm-audit.sh",
  "check-copies": "repo/setup-repo/scripts/check-copies.sh",
  "check-duplicates": "shared/check-duplicates.sh",
  "check-skill-catalog": "shared/check-skill-catalog.sh",
  "check-1k-cross": "shared/check-1k-cross.sh",
  "verdict-parse": "development/build/check-work/verdict-parse.sh",
  "code-quality": "repo/setup-repo/assets/scripts/code-quality-check.sh",
  privacy: "repo/check-privacy.sh",
  "install-hooks": "repo/install-hooks.sh",
  "release-pipeline": "shared/release-pipeline/release-pipeline.sh",
};

export function npmScripts() {
  const scripts = { [`${NPM_PREFIX}sync`]: SYNC_BIN };
  for (const [flag, rel] of Object.entries(TOOLS)) {
    scripts[`${NPM_PREFIX}${flag}`] = `bash ${rel}`;
  }
  return scripts;
}

export function runTool(job) {
  const rel = TOOLS[job.flag];
  const script = join(job.cfg.root, rel);
  if (!existsSync(script)) {
    throw new SyncError(`public-ai-sync: ${rel} is not installed; run with no arguments first`);
  }
  return exitStatus(spawnSync("bash", [script, ...job.args], {
    cwd: job.cfg.root,
    stdio: "inherit",
  }));
}

function exitStatus(result) {
  if (result.status === 0) return 0;
  if (result.status == null) return 1;
  return result.status;
}
