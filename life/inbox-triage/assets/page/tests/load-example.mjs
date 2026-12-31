import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PAGE = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadExampleData() {
  const source = readFileSync(join(PAGE, "data.example.js"), "utf8");
  const window = {};
  runInContext(source, createContext({ window }));
  return JSON.parse(JSON.stringify(window.TRIAGE_DATA));
}
