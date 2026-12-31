import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { exitUsage } from "./exit-usage.mjs";
import { parseJson } from "./parse-json.mjs";

const DEFAULT_CONFIG = ".ai/supply-chain.json";
const KNOWN_KEYS = new Set([
  "lockfiles",
  "min_release_age_days",
  "registry",
  "audit_dirs",
  "audit_level",
  "first_party",
]);

export function loadSupplyChainFile(repoRoot, explicit) {
  const path = resolveConfigPath(repoRoot, explicit);
  if (!path) return {};
  return readConfigFile(path);
}

export function resolveConfigPath(repoRoot, explicit) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, DEFAULT_CONFIG);
  return existsSync(fallback) ? fallback : "";
}

export function pickList(opts) {
  if (opts.cli.length) return opts.cli;
  if (opts.file && opts.file.length) return opts.file;
  return opts.fallback;
}

export function pickValue(opts) {
  if (opts.cli !== undefined && opts.cli !== null && opts.cli !== "") return opts.cli;
  if (opts.file !== undefined && opts.file !== null && opts.file !== "") return opts.file;
  return opts.fallback;
}

function readConfigFile(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    exitUsage(`supply-chain: bad config ${file}`);
  }
  rejectUnknownKeys(parsed);
  return {
    lockfiles: asStringList(parsed.lockfiles, "lockfiles"),
    min_release_age_days: asPositiveInt(parsed.min_release_age_days, "min_release_age_days"),
    registry: asString(parsed.registry, "registry"),
    audit_dirs: asStringList(parsed.audit_dirs, "audit_dirs"),
    audit_level: asString(parsed.audit_level, "audit_level"),
    first_party: asStringList(parsed.first_party, "first_party"),
  };
}

function rejectUnknownKeys(parsed) {
  for (const key of Object.keys(parsed)) {
    if (!KNOWN_KEYS.has(key)) exitUsage(`supply-chain: unknown config key ${key}`);
  }
}

function asStringList(value, key) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage(`supply-chain: ${key} must be a string array`);
  }
  return value;
}

function asString(value, key) {
  if (value == null) return null;
  if (typeof value !== "string" || !value) exitUsage(`supply-chain: ${key} must be a string`);
  return value;
}

function asPositiveInt(value, key) {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0) {
    exitUsage(`supply-chain: ${key} must be a non-negative integer`);
  }
  return value;
}

export { DEFAULT_CONFIG, KNOWN_KEYS };
