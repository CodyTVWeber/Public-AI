import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export async function listOpenTodos() {
  const pack = dirname(fileURLToPath(import.meta.url));
  return JSON.parse(readFileSync(join(pack, "todos.json"), "utf8"));
}
