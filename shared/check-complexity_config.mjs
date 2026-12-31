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
  "roots", "include", "exclude", "thresholds", "depth", "top", "churn",
]);
const HELP = new Set(["-h", "--help"]);
const LIST_FLAGS = { "--root": "roots", "--include": "include", "--exclude": "exclude" };
const INT_FLAGS = { "--depth": "depth", "--top": "top", "--churn": "churn" };
const BOOL_FLAGS = { "--json": "json", "--strict": "strict" };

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
    if (HELP.has(arg)) return { help: true };
    if (BOOL_FLAGS[arg]) {
      args[BOOL_FLAGS[arg]] = true;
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
  if (LIST_FLAGS[ctx.arg]) return pushList(ctx.args[LIST_FLAGS[ctx.arg]], ctx.argv, ctx.index);
  if (ctx.arg === "--config") return setField(ctx, "config", nextArg);
  if (INT_FLAGS[ctx.arg]) return setField(ctx, INT_FLAGS[ctx.arg], nextInt);
  return -1;
}

function pushList(list, argv, index) {
  const value = nextArg(argv, index);
  if (value == null) return -1;
  list.push(value);
  return index + 1;
}

function setField(ctx, key, reader) {
  const value = reader(ctx.argv, ctx.index);
  if (value == null) return -1;
  ctx.args[key] = value;
  return ctx.index + 1;
}

function nextInt(argv, index) {
  const value = argv[index + 1];
  if (value == null || value.startsWith("-")) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) return null;
  return number;
}

function nextArg(argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return null;
  return value;
}

function resolveConfigPath(repoRoot, explicit) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, DEFAULT_CONFIG);
  return existsSync(fallback) ? fallback : "";
}

function readConfigFile(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!isPlainObject(parsed)) exitUsage(`check-complexity: bad config ${file}`);
  assertKeys(parsed, CONFIG_KEYS, "config key");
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
  if (!isPlainObject(value)) exitUsage("check-complexity: thresholds must be an object");
  assertKeys(value, THRESHOLD_KEYS, "threshold");
  for (const key of Object.keys(value)) {
    if (!Number.isFinite(value[key])) exitUsage(`check-complexity: bad threshold ${key}`);
  }
  return value;
}

function asOptionalInt(value) {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0) {
    exitUsage("check-complexity: expected non-negative integer");
  }
  return value;
}

function assertKeys(obj, allowed, label) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) exitUsage(`check-complexity: unknown ${label} ${key}`);
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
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
