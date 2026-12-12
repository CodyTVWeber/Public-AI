import { readFileSync } from "node:fs";
import { filterByTags } from "./morning-brief_queue.mjs";

export function loadRestDay(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

export function filterTodos(todos, ctx) {
  const profile = ctx?.profile;
  const weekday = ctx?.weekday;
  if (!applies(profile, weekday)) return todos;
  const kept = hasAllowConstraint(profile) ? todos.filter((todo) => keepTodo(todo, profile)) : todos;
  return dropExcludedTags(kept, profile);
}

function dropExcludedTags(todos, profile) {
  const tags = list(profile.exclude_tags);
  if (tags.length === 0) return todos;
  return filterByTags(todos, { exclude_tags: tags });
}

function applies(profile, weekday) {
  if (!profile || typeof profile !== "object") return false;
  const days = list(profile.weekdays);
  return days.includes(weekday);
}

function hasAllowConstraint(profile) {
  return list(profile.allow_areas).length + list(profile.allow_tags).length + list(profile.allow_keywords).length > 0;
}

function keepTodo(todo, profile) {
  if (firstOverride(todo, list(profile.override_tags))) return true;
  if (list(profile.deny_keywords).some((k) => keywordHit(todo, k))) return false;
  if (!areaOk(todo, list(profile.allow_areas))) return false;
  if (!tagsOk(todo, list(profile.allow_tags))) return false;
  return keywordsOk(todo, list(profile.allow_keywords));
}

function firstOverride(todo, tags) {
  return tags.some((tag) => list(todo.tags).includes(tag));
}

function areaOk(todo, areas) {
  return areas.length === 0 || areas.includes(todo.area);
}

function tagsOk(todo, allowed) {
  return allowed.length === 0 || list(todo.tags).some((t) => allowed.includes(t));
}

function keywordsOk(todo, keywords) {
  return keywords.length === 0 || keywords.some((k) => keywordHit(todo, k));
}

function keywordHit(todo, keyword) {
  return wordHit(`${todo.text ?? ""} ${todo.notes ?? ""}`, keyword);
}

function wordHit(haystack, needle) {
  if (!needle) return false;
  const escaped = String(needle).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}
