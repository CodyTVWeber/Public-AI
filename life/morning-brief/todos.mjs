import { readFileSync } from "node:fs";
import { join, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveConfig } from "./config-resolve.mjs";

export async function loadTodos(ctx) {
  if (ctx.source === "fixture") return readJson(join(ctx.pack, "fixtures/todos.json"));
  if (ctx.source === "adapter") return loadAdapterTodos(ctx);
  return null;
}

export function fillSuggestedTimes(model) {
  if (!Array.isArray(model?.todos)) return model;
  return { ...model, todos: withSuggestedTimes(model.todos) };
}

export function withSuggestedTimes(todos) {
  return todos.map((todo) => ({ ...todo, suggested_time: suggestedTime(todo) }));
}

export function suggestedTime(todo) {
  return explicitTime(todo) || dueBucket(todo) || tagTime(todo) || ANYTIME;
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

function explicitTime(todo) {
  return namedTime(todo?.suggested_time);
}

function dueBucket(todo) {
  const hour = hourOf(todo?.due ?? todo?.due_time);
  if (hour == null || hour < MORNING_START || hour >= EVENING_END) return "";
  if (hour < MIDDAY_START) return "morning";
  if (hour < AFTERNOON_START) return "midday";
  if (hour < EVENING_START) return "afternoon";
  return "evening";
}

function tagTime(todo) {
  return list(todo?.tags).map(namedTime).find(Boolean) ?? "";
}

function namedTime(value) {
  const key = String(value ?? "").trim().toLowerCase();
  return SUGGESTED_TIMES.includes(key) ? key : "";
}

function hourOf(value) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return hourFromIso(text) ?? hourFromClock(text);
}

function hourFromIso(text) {
  const m = text.match(/T(\d{2}):(\d{2})/);
  return m ? Number(m[1]) : null;
}

function hourFromClock(text) {
  const m = text.match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?$/);
  if (!m) return null;
  const hour = m[3] ? hour12(Number(m[1]), m[3]) : Number(m[1]);
  return hour > LAST_HOUR ? null : hour;
}

function hour12(hour, ap) {
  if (hour === NOON_HOUR) return /^pm$/i.test(ap) ? NOON_HOUR : 0;
  return /^pm$/i.test(ap) ? hour + NOON_HOUR : hour;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

const STR = "string";
const ADAPTER_ERR = "TodosAdapterError";
const ANYTIME = "anytime";
export const SUGGESTED_TIMES = ["morning", "midday", "afternoon", "evening", ANYTIME];
const MORNING_START = 5;
const MIDDAY_START = 11;
const AFTERNOON_START = 14;
const EVENING_START = 17;
const EVENING_END = 22;
const LAST_HOUR = 23;
const NOON_HOUR = 12;
