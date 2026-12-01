import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, posix } from "node:path";
import {
  DEFAULT_NEUTRAL_DIR,
  DEFAULT_VENDORS,
  defaultPathsFor,
  mergeTopsFor,
  neutralLinkDirs,
  parseVendorRows,
  resolveVendors,
} from "./vendors.mjs";

export const DEFAULT_SOURCE = "https://github.com/CodyTVWeber/Public-AI";
export const DEFAULT_TARGET = ".public-ai";
export const DEFAULT_REF = "main";
export const DEFAULT_PATHS = defaultPathsFor(DEFAULT_VENDORS, DEFAULT_NEUTRAL_DIR);
export const FIELD = "publicAiSync";
export const PKG_NAME = "public-ai-sync";

export function loadConfig(env = process.env) {
  const root = consumerRoot(env);
  const pkg = readPkg(join(root, "package.json"));
  const field = objectField(pkg[FIELD]);
  const source = env.PUBLIC_AI_SYNC_SOURCE || field.source || DEFAULT_SOURCE;
  const targetRel = canonicalRel(env.PUBLIC_AI_SYNC_TARGET || field.target || DEFAULT_TARGET)
    || DEFAULT_TARGET;
  const agent = agentConfig(env, field);
  return {
    skip: envFlag(env.PUBLIC_AI_SYNC_SKIP) || skipSelf(root, pkg),
    skipHooks: envFlag(env.PUBLIC_AI_SYNC_SKIP_HOOKS),
    root,
    source: resolveSource(root, source),
    ref: env.PUBLIC_AI_SYNC_REF || field.ref || DEFAULT_REF,
    paths: listedPaths(env, field, agent.defaultPaths),
    ...agent,
    targetRel,
    target: join(root, targetRel),
  };
}

export function consumerRoot(env = process.env) {
  return env.PUBLIC_AI_SYNC_ROOT || env.INIT_CWD || env.npm_config_local_prefix || process.cwd();
}

export function canonicalRel(rel) {
  return collapseRel(rel);
}

function agentConfig(env, field) {
  const neutralDir = canonicalRel(env.PUBLIC_AI_SYNC_NEUTRAL_DIR || field.neutralDir || "")
    || DEFAULT_NEUTRAL_DIR;
  const vendors = resolveVendors(parseVendorRows(env.PUBLIC_AI_SYNC_VENDORS || field.vendors));
  return {
    vendors,
    neutralDir,
    defaultPaths: defaultPathsFor(vendors, neutralDir),
    mergeTops: mergeTopsFor(vendors, neutralDir),
    neutralLinks: neutralLinkDirs(vendors, neutralDir),
  };
}

function listedPaths(env, field, defaults) {
  const fromEnv = splitRaw(env.PUBLIC_AI_SYNC_PATHS);
  if (fromEnv) return uniqueRels(fromEnv);
  const fromField = arrayPaths(field.paths);
  if (fromField) return uniqueRels(fromField);
  return uniqueRels(defaults);
}

function splitRaw(raw) {
  if (raw == null || raw === "") return null;
  return raw.split(",").map((item) => item.trim()).filter(Boolean);
}

function arrayPaths(value) {
  return Array.isArray(value) ? value.map(String) : null;
}

function uniqueRels(items) {
  const out = [];
  for (const item of items) addUniqueRel(out, item);
  return out;
}

function addUniqueRel(out, item) {
  const rel = collapseRel(item);
  if (!rel || out.includes(rel)) return;
  out.push(rel);
}

function collapseRel(rel) {
  const raw = String(rel).trim().replaceAll("\\", "/");
  if (!raw || posix.isAbsolute(raw)) return "";
  const collapsed = posix.normalize(raw).replace(/\/$/, "");
  if (!collapsed || collapsed === ".") return "";
  if (collapsed === ".." || collapsed.startsWith("../")) return "";
  return collapsed;
}

function readPkg(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    return missingPkg(err);
  }
}

function missingPkg(_err) {
  return {};
}

function objectField(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  return {};
}

function envFlag(value) {
  if (value == null || value === "") return false;
  const normalized = String(value).toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

function skipSelf(root, pkg) {
  if (pkg?.name === PKG_NAME) return true;
  return existsSync(join(root, "packages", PKG_NAME, "package.json")) && !pkg?.[FIELD];
}

function resolveSource(root, source) {
  if (/^[a-z]+:\/\//i.test(source) || source.startsWith("git@")) return source;
  return isAbsolute(source) ? source : join(root, source);
}
