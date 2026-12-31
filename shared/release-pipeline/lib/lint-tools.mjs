import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runArgv } from "./run-bash.mjs";

export function lintCleanCode(root, base) {
  return runTool(root, "lint-clean-code.sh", [base || "HEAD"]);
}

export function lintDocs(root, base) {
  return runTool(root, "lint-docs.sh", base ? [base] : []);
}

export function lintImportCycles(root, args) {
  return runNodeTool(root, "check-import-cycles.mjs", args);
}

export function lintComplexity(root, args) {
  return runNodeTool(root, "check-complexity.mjs", args);
}

export function lintArchitecture(root, args) {
  return runNodeTool(root, "check-architecture.mjs", args);
}

export function lintStability(root, args) {
  return runNodeTool(root, "check-stability.mjs", args);
}

export function lintReleaseAge(root, args) {
  return runNodeTool(root, "check-release-age.mjs", args);
}

export function lintNpmAudit(root, args) {
  return runNodeTool(root, "check-npm-audit.mjs", args);
}

function runTool(root, name, args) {
  const script = toolPath(root, name);
  if (!existsSync(script)) {
    return { status: 1, stdout: "", stderr: `${name} is not installed` };
  }
  return runArgv(root, ["bash", script, ...args]);
}

function runNodeTool(root, name, args) {
  const script = toolPath(root, name);
  if (!existsSync(script)) {
    return { status: 1, stdout: "", stderr: `${name} is not installed` };
  }
  return runArgv(root, ["node", script, ...args]);
}

function toolPath(root, name) {
  const synced = join(root, "shared", name);
  if (existsSync(synced)) return synced;
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, "..", "..", name);
}
