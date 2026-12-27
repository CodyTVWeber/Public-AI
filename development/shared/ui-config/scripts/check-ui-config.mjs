#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateConfig } from "./check-ui-config_schema.mjs";
export { CRITIC_IDS, DEFAULT_CRITICS, resolveCritics } from "./check-ui-config_critics.mjs";
export { validateConfig } from "./check-ui-config_schema.mjs";

const USAGE = `Usage: check-ui-config.mjs [--path DIR|FILE] [--file FILE] [--require] [-h|--help]
Resolves the nearest .ai/ui/config.json from --path (default cwd), or validates --file.
Schema: skills/development/shared/ui-config/ui-config.md
Checks: valid JSON object; app.name and/or app.id non-empty strings; vibe and/or personality
  non-empty string; tokens object with typography, radius, motion, ≥1 of palette|surfaces|accent,
  and elevation or light (each string or object; radius may be number); chrome non-empty string
  or object; avoid non-empty string array; optional overrides.era_floor / overrides.slop_ceiling;
  optional critics non-empty string array of known critic ids (default when absent: era,
  anti-ai-slop).
Absent without --require: status absent, exit 0. --require fails absent. --path and --file
are mutually exclusive.
Prints JSON {ok, path, status, errors}.
Exit: 0 valid or absent, 1 invalid or missing-when-required, 2 usage, 3 path missing`;

const EXIT = { ok: 0, invalid: 1, usage: 2, precondition: 3 };
const STATUS = { absent: "absent", invalid: "invalid", valid: "valid" };
const FLAG_PATH = "--path";
const FLAG_FILE = "--file";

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
  let out = { path: process.cwd(), file: "", require: false };
  for (let i = 0; i < argv.length; i++) {
    const taken = takeArg(argv, i);
    if (!taken) return { usage: true };
    out = { ...out, ...taken.patch };
    i = taken.next;
  }
  if (out.file && argv.includes(FLAG_PATH)) return { usage: true };
  if (out.file) return { ...out, path: "" };
  return out;
}

function takeArg(argv, i) {
  const arg = argv[i];
  if (arg === "--require") return { next: i, patch: { require: true } };
  if (arg !== FLAG_PATH && arg !== FLAG_FILE) return null;
  const value = argv[i + 1];
  if (!value || value.startsWith("-")) return null;
  const patch = arg === FLAG_PATH ? { path: path.resolve(value) } : { file: path.resolve(value) };
  return { next: i + 1, patch };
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

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
