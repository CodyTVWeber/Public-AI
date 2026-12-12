#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { countUrgency, fillSections, footerOf } from "./morning-brief_queue-route.mjs";
import { classifyUrgency, epochDay, formatQueueDate, urgencyLabel } from "./morning-brief_queue-time.mjs";

export { classifyUrgency, formatQueueDate, urgencyLabel };

export function buildQueue(todos, config, todayIso) {
  const unique = dedupeTodos(filterByTags(todos, config));
  const sections = fillSections(unique, { sections: list(config?.sections), todayIso });
  const items = sections.flatMap((section) => section.items);
  return queueModel({ config, todayIso, sections, items });
}

export function filterByTags(todos, opts = {}) {
  const include = normTags(opts.include_tags);
  const exclude = normTags(opts.exclude_tags);
  if (include.length === 0 && exclude.length === 0) return todos;
  return todos.filter((todo) => tagGate({ todo, include, exclude }));
}

export function dedupeTodos(todos) {
  const state = { seenSource: new Map(), seenTitle: new Map(), out: [] };
  for (const todo of todos) pushUnique(state, todo);
  return state.out;
}

function queueModel(spec) {
  return {
    title: String(spec.config?.title ?? ""),
    subtitle: String(spec.config?.subtitle ?? ""),
    footer: footerOf(spec.config, spec.sections),
    date: spec.todayIso,
    date_label: formatQueueDate(spec.todayIso),
    counts: countUrgency(spec.items),
    sections: spec.sections,
  };
}

function tagGate(spec) {
  const tags = normTags(spec.todo?.tags);
  if (spec.include.length > 0 && !tags.some((tag) => spec.include.includes(tag))) return false;
  if (spec.exclude.length > 0 && tags.some((tag) => spec.exclude.includes(tag))) return false;
  return true;
}

function normTags(value) {
  return list(value).map(lowerTag).filter(Boolean);
}

function lowerTag(tag) {
  return String(tag).trim().toLowerCase();
}

function pushUnique(state, todo) {
  const sid = String(todo?.source_id ?? "").trim();
  const key = sid || normalizeTitle(todo?.text);
  const map = sid ? state.seenSource : state.seenTitle;
  const index = map.get(key);
  if (index == null) {
    map.set(key, state.out.length);
    state.out.push(todo);
    return;
  }
  state.out[index] = mergedTodo(state.out[index], todo);
}

function normalizeTitle(text) {
  return collapseSpace(stripPunct(String(text ?? "").toLowerCase()).trim());
}

function stripPunct(text) {
  return text.replace(/[^a-z\d]+/g, " ");
}

function collapseSpace(text) {
  return text.replace(/\s+/g, " ");
}

function mergedTodo(first, later) {
  return { ...first, due: earlierDue(first.due, later.due), priority: higherPriority(first.priority, later.priority) };
}

function earlierDue(a, b) {
  const da = epochDay(a);
  const db = epochDay(b);
  if (da == null) return db == null ? a : b;
  if (db == null) return a;
  return da <= db ? a : b;
}

function higherPriority(a, b) {
  const pa = finiteNum(a);
  const pb = finiteNum(b);
  if (pa == null) return pb == null ? a : b;
  if (pb == null) return a;
  return Math.min(pa, pb);
}

function finiteNum(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function failCli(err) {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
}

const running = fileURLToPath(import.meta.url) === process.argv[1];
if (running) {
  import("./morning-brief_queue-cli.mjs").then((mod) => mod.runQueueCli()).catch(failCli);
}
