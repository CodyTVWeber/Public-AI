import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const EXAMPLES = join(ROOT, "examples");
export const SYNTHETIC_RFP = join(EXAMPLES, "synthetic-rfp.txt");

export function run(script, ...args) {
  const result = spawnSync(process.execPath, [join(ROOT, "scripts", `${script}.mjs`), ...args], { encoding: "utf8" });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

export const tempDir = () => mkdtempSync(join(tmpdir(), "contract-pipeline-"));
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value));

export function dissected() {
  const dir = tempDir();
  const result = run("dissect", SYNTHETIC_RFP, "--out", dir, "--strict");
  if (result.code !== 0) throw new Error(`dissect failed: ${result.stderr}`);
  return { dir, requirementsPath: join(dir, "requirements.json"), doc: readJson(join(dir, "requirements.json")) };
}
