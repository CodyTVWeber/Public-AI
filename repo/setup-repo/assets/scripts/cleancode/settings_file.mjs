import fs from "node:fs";
import path from "node:path";

export class ConfigError extends Error {}

const CONFIG_CANDIDATES = [".ai/clean-code.json", "shared/clean-code.json"];
const CONFIG_KEYS = new Set(["exclude"]);
const GLOBSTAR_SLASH_LEN = 3;

export function loadFileConfig(root) {
  if (!root) return { exclude: [] };
  const hit = CONFIG_CANDIDATES.map((rel) => ({ rel, text: readOptional(path.join(root, rel)) }))
    .find((row) => row.text !== null);
  if (!hit) return { exclude: [] };
  const raw = parseObject(hit.text, hit.rel);
  for (const key of Object.keys(raw)) {
    if (!CONFIG_KEYS.has(key)) throw new ConfigError(`unknown clean-code config key '${key}'`);
  }
  return { exclude: asStringList(raw.exclude, hit.rel) };
}

export function pathExcluded(patterns) {
  return (file) => patterns.some((pattern) => globMatch(file.replaceAll("\\", "/"), pattern));
}

function parseObject(text, rel) {
  const raw = parseJson(text, rel);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ConfigError(`${rel} must be a JSON object`);
  }
  return raw;
}

function parseJson(text, rel) {
  try {
    return JSON.parse(text);
  } catch {
    throw new ConfigError(`${rel} is not valid JSON`);
  }
}

function asStringList(value, rel) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new ConfigError(`${rel} exclude must be a string array`);
  }
  return value;
}

function readOptional(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function globMatch(file, pattern) {
  return new RegExp(`^${globBody(pattern)}$`).test(file);
}

function globBody(pattern) {
  let body = "";
  let index = 0;
  while (index < pattern.length) {
    const piece = globPiece(pattern, index);
    body += piece.text;
    index = piece.next;
  }
  return body;
}

function globPiece(pattern, index) {
  if (pattern.startsWith("**/", index)) {
    return { text: "(?:.*/)?", next: index + GLOBSTAR_SLASH_LEN };
  }
  if (pattern[index] === "*" && pattern[index + 1] === "*") {
    return { text: ".*", next: index + 2 };
  }
  if (pattern[index] === "*") return { text: "[^/]*", next: index + 1 };
  if (pattern[index] === "?") return { text: "[^/]", next: index + 1 };
  return { text: escapeRegex(pattern[index]), next: index + 1 };
}

function escapeRegex(ch) {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
