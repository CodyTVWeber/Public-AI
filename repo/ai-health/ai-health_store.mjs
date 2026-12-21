import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CACHE_REL, COUNTS_FILE, SAMPLE_DAYS, SALT_FILE, TELEMETRY_FILE } from "./ai-health_const.mjs";
import { exists, readText } from "./ai-health_fs.mjs";

export function cacheDir(home) {
  return join(home || homedir(), ...CACHE_REL);
}

export function ensureCache(home) {
  const dir = cacheDir(home);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function hashSession(home, session) {
  return createHash("sha256").update(`${readSalt(home)}:${session}`).digest("hex");
}

export function appendEvent(home, event) {
  const dir = ensureCache(home);
  appendFileSync(join(dir, TELEMETRY_FILE), `${JSON.stringify(event)}\n`);
}

export function readEvents(home) {
  const text = readText(join(cacheDir(home), TELEMETRY_FILE)) || "";
  return text.split("\n").filter(Boolean).flatMap(parseEvent);
}

export function rollingCount(home, slug, nowMs = Date.now()) {
  const cutoff = nowMs - SAMPLE_DAYS * MS_PER_DAY;
  return readEvents(home).filter((row) => row.slug === slug && row.at >= cutoff).length;
}

export function writeCounts(home, counts) {
  writeFileSync(join(ensureCache(home), COUNTS_FILE), `${JSON.stringify(counts)}\n`);
}

export function clearBuffer(home) {
  writeFileSync(join(ensureCache(home), TELEMETRY_FILE), "");
}

function readSalt(home) {
  const path = join(ensureCache(home), SALT_FILE);
  if (exists(path)) return (readText(path) || "").trim();
  const salt = randomBytes(SALT_BYTES).toString("hex");
  writeFileSync(path, `${salt}\n`);
  return salt;
}

function parseEvent(line) {
  try {
    return [JSON.parse(line)];
  } catch {
    return [];
  }
}

const MS_PER_DAY = 86400000;
const SALT_BYTES = 16;
