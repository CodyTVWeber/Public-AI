import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PREFIX } from "../lib/common.mjs";
import { buildRequirements } from "../lib/dissect/build.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const EXAMPLES = join(ROOT, "examples");
export const SYNTHETIC_RFP = join(EXAMPLES, "synthetic-rfp.txt");
process.env.NODE_COMPILE_CACHE ??= "/tmp/public-ai-node-compile-cache";

export function run(script, ...args) {
  const result = spawnSync(process.execPath, [join(ROOT, "scripts", `${script}.mjs`), ...args], { encoding: "utf8" });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

export const tempDir = () => mkdtempSync(join(tmpdir(), "contract-pipeline-"));
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));

let dissectedCache;

export function dissected() {
  if (!dissectedCache) writeDissected();
  const dir = tempDir();
  const requirementsPath = join(dir, "requirements.json");
  copyFileSync(dissectedCache.requirementsPath, requirementsPath);
  return { dir, requirementsPath, doc: JSON.parse(dissectedCache.json) };
}

function writeDissected() {
  const dir = tempDir();
  const requirementsPath = join(dir, "requirements.json");
  const doc = buildRequirements(readFileSync(SYNTHETIC_RFP, "utf8"), SYNTHETIC_RFP, DEFAULT_PREFIX);
  writeJson(requirementsPath, doc);
  dissectedCache = { requirementsPath, json: JSON.stringify(doc) };
}
