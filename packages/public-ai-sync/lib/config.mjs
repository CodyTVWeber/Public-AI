import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, posix } from "node:path";
import {
  DEFAULT_NEUTRAL_DIR,
  corePathsFor,
  defaultPathsFor,
  mergeTopsFor,
  neutralLinkDirs,
  parseVendorRows,
  resolveVendors,
} from "./vendors.mjs";

export const DEFAULT_SOURCE = "https://github.com/CodyTVWeber/Public-AI";
export const DEFAULT_TARGET = ".public-ai";
export const DEFAULT_REF = "main";
export const FIELD = "publicAiSync";
export const PKG_NAME = "public-ai-sync";

export function loadConfig(env = process.env) {
  const root = consumerRoot(env);
  const pkg = readPkg(join(root, "package.json"));
  const field = objectField(pkg[FIELD]);
  return configOf({ env, root, pkg, field, agent: agentConfig(env, field) });
}

function configOf(parts) {
  const strict = strictPathsOn(parts.env, parts.field);
  const targetRel = canonicalRel(parts.env.PUBLIC_AI_SYNC_TARGET || parts.field.target || DEFAULT_TARGET)
    || DEFAULT_TARGET;
  return {
    skip: envFlag(parts.env.PUBLIC_AI_SYNC_SKIP) || globalNpm(parts.env) || skipSelf(parts.root, parts.pkg),
    skipHooks: envFlag(parts.env.PUBLIC_AI_SYNC_SKIP_HOOKS),
    strictPaths: strict,
    root: parts.root,
    source: resolveSource(parts.root, parts.env.PUBLIC_AI_SYNC_SOURCE || parts.field.source || DEFAULT_SOURCE),
    ref: parts.env.PUBLIC_AI_SYNC_REF || parts.field.ref || DEFAULT_REF,
    paths: listedPaths(parts.env, parts.field, parts.agent),
    ...parts.agent,
    targetRel,
    target: join(parts.root, targetRel),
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
  const vendors = loadVendors(env, field);
  return {
    vendors,
    neutralDir,
    corePaths: corePathsFor(vendors),
    defaultPaths: defaultPathsFor(vendors, neutralDir),
    mergeTops: mergeTopsFor(vendors, neutralDir),
    neutralLinks: neutralLinkDirs(vendors, neutralDir),
  };
}

function loadVendors(env, field) {
  if (vendorsOff(env, field)) return [];
  return resolveVendors(parseVendorRows(env.PUBLIC_AI_SYNC_VENDORS || field.vendors));
}

function vendorsOff(env, field) {
  if (offFlag(env.PUBLIC_AI_SYNC_VENDORS)) return true;
  return field.vendors === false;
}

function listedPaths(env, field, agent) {
  const explicit = explicitRels(env, field);
  if (explicit === null) return uniqueRels(agent.defaultPaths);
  warnEscaped(explicit);
  if (strictPathsOn(env, field)) return uniqueRels(explicit);
  return mergeRequired(explicit, agent.corePaths);
}

function explicitRels(env, field) {
  const fromEnv = splitRaw(env.PUBLIC_AI_SYNC_PATHS);
  if (fromEnv) return fromEnv;
  return arrayPaths(field.paths);
}

function mergeRequired(explicit, core) {
  const merged = uniqueRels([...core, ...explicit]);
  warnAdded(uniqueRels(explicit), merged);
  return merged;
}

function warnAdded(listed, merged) {
  const added = merged.filter((rel) => !listed.includes(rel));
  if (!added.length) return;
  process.stderr.write(
    `public-ai-sync: adding required paths omitted from publicAiSync.paths: ${added.join(", ")}\n`,
  );
}

function warnEscaped(raw) {
  const skipped = raw.filter((item) => !collapseRel(item));
  if (!skipped.length) return;
  process.stderr.write(
    `public-ai-sync: skipping paths that leave the consumer root: ${skipped.join(", ")}\n`,
  );
}

function strictPathsOn(env, field) {
  return envFlag(env.PUBLIC_AI_SYNC_STRICT_PATHS) || field.strictPaths === true;
}

function offFlag(value) {
  if (value == null || value === "") return false;
  const normalized = String(value).toLowerCase();
  return normalized === "false" || normalized === "0" || normalized === "no";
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

function globalNpm(env) {
  return envFlag(env.npm_config_global);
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
