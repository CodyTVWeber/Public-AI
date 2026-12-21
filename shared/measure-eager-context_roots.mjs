import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const BYTES_PER_TOKEN = 4;

export function tokensOf(bytes) {
  return Math.ceil(bytes / BYTES_PER_TOKEN);
}

export function frontmatterOf(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return match ? match[1] : "";
}

export function fieldOf(front, key) {
  const match = new RegExp(`^${key}:[ \\t]*(.*)$`, "m").exec(front);
  return match ? match[1].trim() : null;
}

function hasKey(front, key) {
  return new RegExp(`^${key}:`, "m").test(front);
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function listedBytes(skillFile) {
  const text = readText(skillFile);
  if (text === null) return 0;
  const front = frontmatterOf(text);
  if (fieldOf(front, "disable-model-invocation") === "true") return 0;
  const name = fieldOf(front, "name") ?? "";
  const description = fieldOf(front, "description") ?? "";
  return Buffer.byteLength(name) + Buffer.byteLength(description);
}

export function skillRootBytes(dir) {
  if (!existsSync(dir)) return 0;
  let bytes = 0;
  for (const entry of readdirSync(dir)) bytes += listedBytes(join(dir, entry, "SKILL.md"));
  return bytes;
}

function isEager(path) {
  const text = readText(path);
  return text !== null && !hasKey(frontmatterOf(text), "paths");
}

function fileSize(path) {
  return statSync(path).size;
}

export function rulesBytes(dir) {
  if (!existsSync(dir)) return 0;
  let bytes = 0;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isFile() && isEager(path)) bytes += fileSize(path);
  }
  return bytes;
}

export function entryBytes(root) {
  let bytes = 0;
  for (const name of ["AGENTS.md", "CLAUDE.md"]) {
    const path = join(root, name);
    if (existsSync(path)) bytes += fileSize(path);
  }
  return bytes;
}

export function sizeOrNull(path) {
  return existsSync(path) ? fileSize(path) : null;
}
