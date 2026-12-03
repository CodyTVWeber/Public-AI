#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Usage: check-ui-lists.mjs [--root DIR] [-h|--help]
Validates DIR/.ai/ui/branding.json and DIR/.ai/ui/design-systems.json (DIR defaults to the cwd).
Schema: skills/development/shared/ui/references/ui-lists.md
Checks per present file: valid JSON, non-empty array, entries are objects, required string fields
  (name, source, fidelity, notes; branding adds tokens; design-systems adds package, docs),
  non-empty name and source, unique names, fidelity in exact|partial|reference,
  tokens is an object of known keys or a repo-relative path that exists under DIR,
  components is a map of strings.
An absent file is reported as absent: skills fall back to the generic default.
Prints JSON {ok, root, files: {branding, design-systems}, errors}.
Exit: 0 valid or absent, 1 invalid, 2 usage, 3 root missing`;

const EXIT = { ok: 0, invalid: 1, usage: 2, precondition: 3 };
const STATUS = { absent: "absent", invalid: "invalid", valid: "valid" };
const STRING = "string";
const FIDELITY = ["exact", "partial", "reference"];
const TOKEN_KEYS = ["color", "type", "spacing", "radius", "motion", "imagery", "voice"];
const BASE_FIELDS = ["name", "source", "fidelity", "notes"];
const LISTS = {
  branding: { fields: BASE_FIELDS, check: brandingErrors },
  "design-systems": { fields: [...BASE_FIELDS, "package", "docs"], check: designSystemErrors },
};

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
  if (!existsSync(args.root) || !statSync(args.root).isDirectory()) {
    console.error("root is not a directory: " + args.root);
    return EXIT.precondition;
  }
  const report = checkLists(args.root);
  console.log(JSON.stringify(report));
  return report.ok ? EXIT.ok : EXIT.invalid;
}

export function checkLists(root) {
  const files = {};
  const errors = [];
  for (const [list, spec] of Object.entries(LISTS)) {
    const result = checkFile({ root, list, spec });
    files[list] = { status: result.status, entries: result.entries };
    errors.push(...result.errors);
  }
  return { ok: !errors.length, root, files, errors };
}

function parseArgs(argv) {
  if (argv.includes("-h") || argv.includes("--help")) return { help: true };
  if (!argv.length) return { root: process.cwd() };
  if (argv.length === 2 && argv[0] === "--root" && argv[1]) return { root: path.resolve(argv[1]) };
  return { usage: true };
}

function checkFile(scope) {
  const file = path.join(scope.root, ".ai", "ui", scope.list + ".json");
  if (!existsSync(file)) return { status: STATUS.absent, entries: 0, errors: [] };
  const parsed = readJson(file);
  if (parsed.error) return { status: STATUS.invalid, entries: 0, errors: [scope.list + ": " + parsed.error] };
  if (!Array.isArray(parsed.value) || !parsed.value.length) {
    return { status: STATUS.invalid, entries: 0, errors: [scope.list + ": must be a non-empty array"] };
  }
  const errors = entriesErrors(scope, parsed.value);
  return { status: errors.length ? STATUS.invalid : STATUS.valid, entries: parsed.value.length, errors };
}

function readJson(file) {
  try {
    return { value: JSON.parse(readFileSync(file, "utf8")) };
  } catch (err) {
    return { error: "invalid JSON: " + err.message };
  }
}

function entriesErrors(scope, entries) {
  const errors = [];
  const seen = new Set();
  entries.forEach((entry, index) => {
    const item = { root: scope.root, where: scope.list + "[" + index + "]", entry };
    if (!isObject(entry)) {
      errors.push(item.where + ": entry must be an object");
      return;
    }
    if (seen.has(entry.name)) errors.push(item.where + ": duplicate name " + JSON.stringify(entry.name));
    seen.add(entry.name);
    errors.push(...fieldErrors(item, scope.spec.fields), ...scope.spec.check(item));
  });
  return errors;
}

function fieldErrors(item, fields) {
  const { where, entry } = item;
  const errors = fields.filter((field) => typeof entry[field] !== STRING).map((field) => where + ": " + field + " must be a string");
  for (const field of ["name", "source"]) {
    if (typeof entry[field] === STRING && !entry[field].trim()) errors.push(where + ": " + field + " is empty");
  }
  if (typeof entry.fidelity === STRING && !FIDELITY.includes(entry.fidelity)) {
    errors.push(where + ": fidelity must be one of " + FIDELITY.join("|"));
  }
  return errors;
}

function brandingErrors(item) {
  const { tokens } = item.entry;
  if (typeof tokens === STRING) return tokenPathErrors(item);
  if (!isObject(tokens)) return [item.where + ": tokens must be a path or an object"];
  return Object.keys(tokens).filter((key) => !TOKEN_KEYS.includes(key))
    .map((key) => item.where + ": unknown tokens key " + key + " (use " + TOKEN_KEYS.join(", ") + ")");
}

function tokenPathErrors(item) {
  const { root, where, entry } = item;
  const target = path.resolve(root, entry.tokens);
  const inside = entry.tokens && !path.isAbsolute(entry.tokens) && !path.relative(root, target).startsWith("..");
  if (!inside) return [where + ": tokens path must be repo-relative: " + entry.tokens];
  return existsSync(target) ? [] : [where + ": tokens path not found: " + entry.tokens];
}

function designSystemErrors(item) {
  if (!("components" in item.entry)) return [];
  const { components } = item.entry;
  const valid = isObject(components) && Object.values(components).every((value) => typeof value === STRING);
  return valid ? [] : [item.where + ": components must be a map of strings"];
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
