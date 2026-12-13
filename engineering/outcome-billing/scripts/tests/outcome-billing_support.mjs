import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

export function runScript(name, value) {
  const file = writeJson(value);
  return spawnSync(process.execPath, [join(HERE, "..", name), "--file", file], { encoding: "utf8" });
}

function writeJson(value) {
  const dir = mkdtempSync(join(tmpdir(), "outcome-billing-"));
  const file = join(dir, "input.json");
  writeFileSync(file, JSON.stringify(value));
  return file;
}
