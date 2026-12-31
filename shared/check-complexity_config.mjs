import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { exitUsage } from "./exit-usage.mjs";
import { parseJson } from "./parse-json.mjs";
import { DEFAULT_THRESHOLDS } from "./check-complexity_report.mjs";

export const DEFAULT_CONFIG = ".ai/complexity.json";
export const DEFAULT_INCLUDE = ["**/*.{mjs,js,cjs,ts,tsx,sh,py,kt,java,go,rs,rb}"];
export const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/vendor/**",
  "**/.git/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.public-ai/**",
];
export const DEFAULT_DEPTH = 3;
export const DEFAULT_TOP = 15;
export const DEFAULT_CHURN = 200;

const THRESHOLD_KEYS = new Set(Object.keys(DEFAULT_THRESHOLDS));
const CONFIG_KEYS = new Set([
  "roots",
  "include",
  "exclude",
  "thresholds",
  "depth",
  "top",
  "churn",
]);

export function loadConfig(repoRoot, args) {
  const file = resolveConfigPath(repoRoot, args.config);
  const fromFile = file ? readConfigFile(file) : {};
  return {
    roots: pickList(args.roots, fromFile.roots, ["."]),
    include: pickList(args.include, fromFile.include, DEFAULT_INCLUDE),
    exclude: pickList(args.exclude, fromFile.exclude, DEFAULT_EXCLUDE),
    thresholds: { ...DEFAULT_THRESHOLDS, ...(fromFile.thresholds || {}) },
    depth: pickNum(args.depth, fromFile.depth, DEFAULT_DEPTH),
    top: pickNum(args.top, fromFile.top, DEFAULT_TOP),
    churn: pickNum(args.churn, fromFile.churn, DEFAULT_CHURN),
  };
}

export function parseArgs(argv) {
  const args = blankArgs();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (arg === "--strict") {
      args.strict = true;
      continue;
    }
    const stepped = applyArg({ args, argv, index, arg });
    if (stepped < 0) return { error: true };
    index = stepped;
  }
  return args;
}

function blankArgs() {
  return {
    roots: [],
    include: [],
    exclude: [],
    config: "",
    depth: null,
    top: null,
    churn: null,
    json: false,
    strict: false,
  };
}

function applyArg(ctx) {
  if (ctx.arg === "--root") return pushList(ctx.args.roots, ctx.argv, ctx.index);
  if (ctx.arg === "--include") return pushList(ctx.args.include, ctx.argv, ctx.index);
  if (ctx.arg === "--exclude") return pushList(ctx.args.exclude, ctx.argv, ctx.index);
  if (ctx.arg === "--config") return setString(ctx.args, "config", ctx.argv, ctx.index);
  if (ctx.arg === "--depth") return setInt(ctx.args, "depth", ctx.argv, ctx.index);
  if (ctx.arg === "--top") return setInt(ctx.args, "top", ctx.argv, ctx.index);
  if (ctx.arg === "--churn") return setInt(ctx.args, "churn", ctx.argv, ctx.index);
  return -1;
}

function pushList(list, argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return -1;
  list.push(value);
  return index + 1;
}

function setString(args, key, argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return -1;
  args[key] = value;
  return index + 1;
}

function setInt(args, key, argv, index) {
  const value = argv[index + 1];
  if (value == null || value.startsWith("-")) return -1;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) return -1;
  args[key] = number;
  return index + 1;
}

function resolveConfigPath(repoRoot, explicit) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, DEFAULT_CONFIG);
  return existsSync(fallback) ? fallback : "";
}

function readConfigFile(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    exitUsage(`check-complexity: bad config ${file}`);
  }
  for (const key of Object.keys(parsed)) {
    if (!CONFIG_KEYS.has(key)) exitUsage(`check-complexity: unknown config key ${key}`);
  }
  return {
    roots: asStringList(parsed.roots),
    include: asStringList(parsed.include),
    exclude: asStringList(parsed.exclude),
    thresholds: asThresholds(parsed.thresholds),
    depth: asOptionalInt(parsed.depth),
    top: asOptionalInt(parsed.top),
    churn: asOptionalInt(parsed.churn),
  };
}

function asStringList(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage("check-complexity: config lists must be string arrays");
  }
  return value;
}

function asThresholds(value) {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    exitUsage("check-complexity: thresholds must be an object");
  }
  for (const key of Object.keys(value)) {
    if (!THRESHOLD_KEYS.has(key)) exitUsage(`check-complexity: unknown threshold ${key}`);
    if (!Number.isFinite(value[key])) exitUsage(`check-complexity: bad threshold ${key}`);
  }
  return value;
}

function asOptionalInt(value) {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0) exitUsage("check-complexity: expected non-negative integer");
  return value;
}

function pickList(cli, file, fallback) {
  if (cli.length) return cli;
  if (file && file.length) return file;
  return fallback;
}

function pickNum(cli, file, fallback) {
  if (cli != null) return cli;
  if (file != null) return file;
  return fallback;
}
