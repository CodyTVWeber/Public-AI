#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Usage: check-ui-config.mjs [--path DIR|FILE] [--file FILE] [--require] [-h|--help]
Resolves the nearest .ai/ui/config.json from --path (default cwd), or validates --file.
Schema: skills/development/shared/ui-config/ui-config.md
Checks: valid JSON object; app.name and/or app.id non-empty strings; vibe and/or personality
  non-empty string; tokens object with typography, radius, motion, ≥1 of palette|surfaces|accent,
  and elevation or light (each string or object; radius may be number); chrome non-empty string
  or object; avoid non-empty string array; optional overrides.era_floor / overrides.slop_ceiling.
Absent without --require: status absent, exit 0. --require fails absent. --path and --file
are mutually exclusive.
Prints JSON {ok, path, status, errors}.
Exit: 0 valid or absent, 1 invalid or missing-when-required, 2 usage, 3 path missing`;

const EXIT = { ok: 0, invalid: 1, usage: 2, precondition: 3 };
const STATUS = { absent: "absent", invalid: "invalid", valid: "valid" };
const FLAG_PATH = "--path";
const FLAG_FILE = "--file";
const KEY_RADIUS = "radius";
const COLOR_KEYS = ["palette", "surfaces", "accent"];
const TOKEN_REQUIRED = ["typography", KEY_RADIUS, "motion"];
const DEPTH_KEYS = ["elevation", "light"];
const OVERRIDE_KEYS = ["era_floor", "slop_ceiling"];

export function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return EXIT.ok;
  }
  if (args.usage) {
    console.error(USAGE);
    return EXIT.usage;
  }
  const report = args.file ? checkFile(args.file, args.require) : checkPath(args.path, args.require);
  if (report.precondition) {
    console.error(report.precondition);
    return EXIT.precondition;
  }
  console.log(JSON.stringify({ ok: report.ok, path: report.path, status: report.status, errors: report.errors }));
  return report.ok ? EXIT.ok : EXIT.invalid;
}

function parseArgs(argv) {
  if (argv.includes("-h") || argv.includes("--help")) return { help: true };
  const out = { path: process.cwd(), file: "", require: false };
  for (let i = 0; i < argv.length; i++) {
    const taken = takeArg(argv, i, out);
    if (!taken) return { usage: true };
    i = taken;
  }
  if (out.file && argv.includes(FLAG_PATH)) return { usage: true };
  if (out.file) out.path = "";
  return out;
}

function takeArg(argv, i, out) {
  const arg = argv[i];
  if (arg === "--require") {
    out.require = true;
    return i;
  }
  if (arg !== FLAG_PATH && arg !== FLAG_FILE) return null;
  const value = argv[i + 1];
  if (!value || value.startsWith("-")) return null;
  if (arg === FLAG_PATH) out.path = path.resolve(value);
  else out.file = path.resolve(value);
  return i + 1;
}

function checkPath(target, require) {
  if (!existsSync(target)) return { precondition: "path missing: " + target };
  const found = resolveConfigPath(target);
  if (!found) return absentReport(target, require);
  return validateAt(found);
}

function checkFile(file, require) {
  if (!existsSync(file)) {
    if (require) return { ok: false, path: file, status: STATUS.absent, errors: ["config file missing: " + file] };
    return { precondition: "path missing: " + file };
  }
  return validateAt(file);
}

function absentReport(target, require) {
  return {
    ok: !require,
    path: null,
    status: STATUS.absent,
    errors: require ? ["config not found from " + target] : [],
  };
}

function validateAt(file) {
  const parsed = readJson(file);
  if (parsed.error) return { ok: false, path: file, status: STATUS.invalid, errors: [parsed.error] };
  const errors = validateConfig(parsed.value);
  return { ok: !errors.length, path: file, status: errors.length ? STATUS.invalid : STATUS.valid, errors };
}

function readJson(file) {
  try {
    return { value: JSON.parse(readFileSync(file, "utf8")) };
  } catch (err) {
    return { error: "invalid JSON: " + err.message };
  }
}

export function resolveConfigPath(fromPath) {
  let dir = path.resolve(fromPath);
  if (existsSync(dir) && !statSync(dir).isDirectory()) dir = path.dirname(dir);
  while (true) {
    const candidate = path.join(dir, ".ai", "ui", "config.json");
    if (existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function validateConfig(value) {
  if (!isObject(value)) return ["config must be an object"];
  return [
    ...appErrors(value.app),
    ...vibeErrors(value),
    ...tokenErrors(value.tokens),
    ...chromeErrors(value.chrome),
    ...avoidErrors(value.avoid),
    ...overrideErrors(value.overrides),
  ];
}

function appErrors(app) {
  if (!isObject(app)) return ["app must be an object"];
  const nameOk = nonEmptyString(app.name);
  const idOk = nonEmptyString(app.id);
  if (!nameOk && "name" in app) return ["app.name must be a non-empty string"];
  if (!idOk && "id" in app) return ["app.id must be a non-empty string"];
  if (!nameOk && !idOk) return ["app must have non-empty name and/or id"];
  return [];
}

function vibeErrors(value) {
  const vibeOk = nonEmptyString(value.vibe);
  const personalityOk = nonEmptyString(value.personality);
  if ("vibe" in value && !vibeOk) return ["vibe must be a non-empty string"];
  if ("personality" in value && !personalityOk) return ["personality must be a non-empty string"];
  if (!vibeOk && !personalityOk) return ["vibe and/or personality must be a non-empty string"];
  return [];
}

function tokenErrors(tokens) {
  if (!isObject(tokens)) return ["tokens must be an object"];
  const errors = TOKEN_REQUIRED.filter((key) => !tokenValueOk(tokens[key], key === KEY_RADIUS))
    .map((key) => "tokens." + key + " must be a string, object" + (key === KEY_RADIUS ? ", or number" : ""));
  if (!COLOR_KEYS.some((key) => tokenValueOk(tokens[key], false))) {
    errors.push("tokens must include palette, surfaces, and/or accent");
  }
  if (!DEPTH_KEYS.some((key) => tokenValueOk(tokens[key], false))) {
    errors.push("tokens must include elevation or light");
  }
  return errors;
}

function tokenValueOk(value, allowNumber) {
  if (nonEmptyString(value) || isObject(value)) return true;
  return allowNumber && typeof value === "number" && Number.isFinite(value);
}

function chromeErrors(chrome) {
  if (nonEmptyString(chrome) || isObject(chrome)) return [];
  return ["chrome must be a non-empty string or object"];
}

function avoidErrors(avoid) {
  const ok = Array.isArray(avoid) && avoid.length && avoid.every((item) => nonEmptyString(item));
  return ok ? [] : ["avoid must be a non-empty string array"];
}

function overrideErrors(overrides) {
  if (overrides === undefined) return [];
  if (!isObject(overrides)) return ["overrides must be an object"];
  return OVERRIDE_KEYS.filter((key) => key in overrides && !overrideValueOk(overrides[key]))
    .map((key) => "overrides." + key + " must be a string or number");
}

function overrideValueOk(value) {
  return nonEmptyString(value) || (typeof value === "number" && Number.isFinite(value));
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
