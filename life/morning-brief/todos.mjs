import { readFileSync } from "node:fs";
import { join, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveConfig } from "./config-resolve.mjs";

export async function loadTodos(ctx) {
  if (ctx.source === "fixture") return readJson(join(ctx.pack, "fixtures/todos.json"));
  if (ctx.source === "adapter") return loadAdapterTodos(ctx);
  return null;
}

async function loadAdapterTodos(ctx) {
  const path = adapterPath(ctx);
  if (!path) throw adapterError("todos: missing adapter path");
  const mod = await importAdapter(path);
  if (typeof mod.listOpenTodos !== "function") {
    throw adapterError("todos: adapter must export listOpenTodos");
  }
  const items = await callAdapter(mod.listOpenTodos, ctx);
  if (!Array.isArray(items)) throw adapterError("todos: adapter must return an array");
  return items;
}

function adapterPath(ctx) {
  const flagged = typeof ctx.adapter === STR ? ctx.adapter.trim() : "";
  return flagged || resolveConfig(ctx.config).todos_adapter;
}

async function importAdapter(path) {
  try {
    return await import(pathToFileURL(resolvePath(path)).href);
  } catch {
    throw adapterError("todos: adapter failed to load");
  }
}

async function callAdapter(listOpenTodos, ctx) {
  try {
    return await listOpenTodos({ config: ctx.config ?? {}, date: ctx.date });
  } catch (err) {
    if (err?.name === ADAPTER_ERR) throw err;
    throw adapterError("todos: adapter failed");
  }
}

function adapterError(message) {
  const err = new Error(message);
  err.name = ADAPTER_ERR;
  return err;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

const STR = "string";
const ADAPTER_ERR = "TodosAdapterError";
