import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const SCHEMA_VERSION = 1;
export const LINK_STATUSES = ["covered", "partial", "deferred", "na"];
export const WAIVER_STATUSES = ["deferred", "na"];
export const DEFAULT_PREFIX = "RFP";
export const EXIT = { OK: 0, FAIL: 1, USAGE: 2, INPUT: 3 };

export function die(message, code = EXIT.USAGE) {
  process.stderr.write(`error: ${message}\n`);
  process.exit(code);
}

export const normalizeSpace = (text) => text.trim().split(/\s+/).join(" ");
export const sha256Bytes = (data) => createHash("sha256").update(data).digest("hex");
export const sha256File = (path) => sha256Bytes(readFileSync(path));
export const shortHash = (text) => createHash("sha1").update(normalizeSpace(text).toLowerCase()).digest("hex").slice(0, 8);
export const addressId = (doc, address) => `${doc}:${address}`;
export const pad = (n, width = 2) => String(n).padStart(width, "0");
export const escapeCell = (text) => String(text).replaceAll("|", "\\|").replaceAll("\n", " ");

export function loadJson(path) {
  const text = readOrDie(path);
  try {
    return JSON.parse(text);
  } catch (err) {
    return die(`invalid JSON in ${path}: ${err.message}`, EXIT.INPUT);
  }
}

export function readOrDie(path) {
  try {
    return readFileSync(path, "utf8");
  } catch (err) {
    return die(err.code === "ENOENT" ? `file not found: ${path}` : `cannot read ${path}: ${err.message}`, EXIT.INPUT);
  }
}

export function writeText(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text.endsWith("\n") ? text : text + "\n");
}

export const writeJson = (path, value) => writeText(path, JSON.stringify(value, null, 2));

export function requireRequirements(doc) {
  if (!doc || !Array.isArray(doc.requirements)) die("requirements.json: missing 'requirements' list", EXIT.INPUT);
  return doc.requirements;
}

export function countBy(items, keyOf) {
  const counts = new Map();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return counts;
}
