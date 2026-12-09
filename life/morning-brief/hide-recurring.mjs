import { readFileSync } from "node:fs";

export function loadHideConfig(path) {
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    return { hide_title_patterns: list(data.hide_title_patterns) };
  } catch {
    return { hide_title_patterns: [] };
  }
}

export function hideRecurring(events, config) {
  const patterns = list(config?.hide_title_patterns);
  if (patterns.length === 0) return events;
  return events.filter((event) => !hidesEvent(event, patterns));
}

function hidesEvent(event, patterns) {
  if (event.allday) return false;
  if (event.recurring === false) return false;
  return patterns.some((pattern) => titleMatches(event.title ?? "", pattern));
}

function titleMatches(title, pattern) {
  if (!pattern) return false;
  const escaped = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}$`, "i").test(title.trim());
}

function list(value) {
  return Array.isArray(value) ? value : [];
}
