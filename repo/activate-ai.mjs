#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCopies } from "./activate-copies.mjs";
import { diffFacts } from "./activate-git.mjs";
import { parseMap, select } from "./activate-select.mjs";

const USAGE = `Usage: activate-ai.mjs <base> [--root DIR] [--map FILE] [--copies FILE] [--print json|tests]
AI files and tests for git diff <base>...HEAD.
Changed paths, plus impact: copy pairs, the owning skill, the paired test, and one hop of files that name a changed source file.
Map rows turn on by path class (code, test, docs, ui, db, script, security, catalog, copies).
Review stages stay with development/review/review/scripts/stages.sh.
full is true when suite machinery changed; tests is then empty and the caller runs the whole suite.
--print tests writes full or selected, then one test path per line when selected.
Installed copies under setup-repo/assets stay out of the suite.
Exit: 0 ok, 2 usage, 3 precondition (not a repo, bad base, map missing)`;

const FULL_WORD = "full";
const LINE_SELECTED = "selected";
const PRINT_JSON = "json";
const PRINT_TESTS = "tests";
const ENCODING = "utf8";
const EXIT_OK = 0;
const EXIT_USAGE = 2;
const EXIT_PRECONDITION = 3;
const FLAG_KEYS = { "--root": "root", "--map": "mapPath", "--copies": "copiesPath", "--print": "print" };

export function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return EXIT_OK;
  }
  if (args.error) {
    console.error(USAGE);
    return EXIT_USAGE;
  }
  return reportExit(args);
}

export function reportExit(args) {
  try {
    writeReport(loadReport(args), args.print);
    return EXIT_OK;
  } catch (err) {
    console.error(err.message);
    return err.code || EXIT_PRECONDITION;
  }
}

export function loadReport(args) {
  const facts = diffFacts(args.root, args.base);
  const copiesPath = copiesPathOf(args);
  const copies = existsSync(copiesPath) ? parseCopies(readFileSync(copiesPath, ENCODING)) : parseCopies("");
  return select({
    base: args.base,
    changed: facts.changed,
    tracked: facts.tracked,
    map: parseMap(requiredText(mapPathOf(args))),
    copies,
    skillDirs: facts.skillDirs,
    dependents: facts.dependents,
    dependentsCapped: facts.dependentsCapped,
  });
}

function parseArgs(argv) {
  let state = { ...blankArgs(), argv };
  for (let index = 0; index < argv.length; index += 1) {
    state = readToken({ ...state, index });
    index = state.index;
  }
  return finishArgs(state);
}

function writeReport(report, mode) {
  if (mode !== PRINT_TESTS) {
    console.log(JSON.stringify(report));
    return;
  }
  console.log(report.full ? FULL_WORD : LINE_SELECTED);
  if (report.full) return;
  for (const file of report.tests) console.log(file);
}

function readToken(state) {
  const token = state.argv[state.index];
  if (token === "-h" || token === "--help") return { ...state, help: true };
  if (FLAG_KEYS[token]) return readFlag(state);
  if (token.startsWith("-") || state.base) return { ...state, error: true };
  return { ...state, base: token };
}

function readFlag(state) {
  const value = state.argv[state.index + 1];
  if (!value || value.startsWith("-")) return { ...state, error: true };
  return { ...state, [FLAG_KEYS[state.argv[state.index]]]: value, index: state.index + 1 };
}

function finishArgs(state) {
  const args = {
    root: state.root, mapPath: state.mapPath, copiesPath: state.copiesPath,
    print: state.print, base: state.base, help: state.help, error: state.error,
  };
  if (!args.help && !args.base) args.error = true;
  if (args.print !== PRINT_JSON && args.print !== PRINT_TESTS) args.error = true;
  if (!args.root) args.root = process.cwd();
  return args;
}

function blankArgs() {
  return {
    root: "", mapPath: "", copiesPath: "", print: PRINT_JSON, base: "",
    help: false, error: false, index: 0, argv: [],
  };
}

function mapPathOf(args) {
  if (args.mapPath) return args.mapPath;
  return fileURLToPath(new URL("./activate-ai.map", import.meta.url));
}

function copiesPathOf(args) {
  if (args.copiesPath) return args.copiesPath;
  return path.join(args.root, "repo/setup-repo/scripts/copies.list");
}

function requiredText(filePath) {
  if (!existsSync(filePath)) throw missingMap(filePath);
  return readFileSync(filePath, ENCODING);
}

function missingMap(filePath) {
  const err = new Error("map not found: " + filePath);
  err.code = EXIT_PRECONDITION;
  return err;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(path.resolve(process.argv[1]))) {
  process.exit(main(process.argv.slice(2)));
}
