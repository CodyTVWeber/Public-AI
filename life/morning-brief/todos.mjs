import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadTodos(source, pack) {
  if (source === "fixture") return readJson(join(pack, "fixtures/todos.json"));
  if (source === "adapter") return listOpenTodos();
  return null;
}

export function listOpenTodos() {
  throw new Error("live to-do adapter lives in the consumer");
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
