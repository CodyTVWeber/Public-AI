#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadStackPaths } from "./stack-paths.mjs";
import {
  failSafeGlobsFromStack,
  normalizePath,
  parseSuitesConfig,
  selectSuites,
  splitPaths,
} from "./select-suites_lib.mjs";

const USAGE = `Usage: select-suites.mjs [--root DIR] [--config FILE] [--full] [--json] [--paths FILE|-] [PATH...]
Select CI suites whose declared paths the diff touches. Never disables a suite.
--full forces every suite (default/release branches). Absent --full: fail-safe
paths (shared config, lockfiles, CI, protected) or any unmapped path → full.
Exit: 0 ok, 2 usage, 3 bad input`;

const EXIT_OK = 0;
const EXIT_USAGE = 2;
const EXIT_BAD = 3;
const CONFIG_REL = ".ai/suites.json";

export { failSafeGlobsFromStack, parseSuitesConfig, selectSuites } from "./select-suites_lib.mjs";

export function main(argv, io = defaultIo()) {
  const args = parseArgs(argv);
  if (args.help) {
    io.stdout.write(`${USAGE}\n`);
    return EXIT_OK;
  }
  if (args.error) {
    io.stderr.write(`${USAGE}\n`);
    return EXIT_USAGE;
  }
  return reportExit(args, io);
}

function reportExit(args, io) {
  try {
    writeSelection({ report: loadSelection(args, io), asJson: args.json, io });
    return EXIT_OK;
  } catch (err) {
    io.stderr.write(`${err.message}\n`);
    return err.code || EXIT_BAD;
  }
}

function loadSelection(args, io) {
  const root = args.root || io.cwd();
  const configPath = args.configPath || join(root, CONFIG_REL);
  return selectSuites({
    suites: loadSuites(configPath),
    changed: readChanged(args, io),
    forceFull: args.forceFull,
    failSafeGlobs: failSafeGlobsFromStack(loadStackPaths(root)),
  });
}

function writeSelection(ctx) {
  if (ctx.asJson) {
    ctx.io.stdout.write(`${JSON.stringify(ctx.report)}\n`);
    return;
  }
  if (ctx.report.full) {
    ctx.io.stdout.write("full\n");
    return;
  }
  for (const id of ctx.report.suites) ctx.io.stdout.write(`${id}\n`);
}

function loadSuites(configPath) {
  if (!existsSync(configPath)) throw badInput(`suites config not found: ${configPath}`);
  return parseSuitesConfig(readFileSync(configPath, "utf8"));
}

function readChanged(args, io) {
  if (args.pathsFile) {
    const text = args.pathsFile === "-" ? io.readStdin() : readFileSync(args.pathsFile, "utf8");
    return splitPaths(text);
  }
  return unique(args.paths.map(normalizePath).filter(Boolean));
}

function parseArgs(argv) {
  const state = blankArgs();
  for (let index = 0; index < argv.length; index += 1) {
    const step = readToken({ state, argv, index });
    Object.assign(state, step.state);
    index = step.index;
  }
  if (!state.help && !state.forceFull && !state.pathsFile && !state.paths.length) {
    state.error = true;
  }
  return state;
}

function readToken(ctx) {
  const token = ctx.argv[ctx.index];
  if (token === "-h" || token === "--help") return { state: { help: true }, index: ctx.index };
  if (token === "--full") return { state: { forceFull: true }, index: ctx.index };
  if (token === "--json") return { state: { json: true }, index: ctx.index };
  if (token === "--root" || token === "--config" || token === "--paths") {
    return readValueFlag({ ...ctx, token });
  }
  if (token.startsWith("-")) return { state: { error: true }, index: ctx.index };
  const paths = ctx.state.paths;
  return { state: { paths: [...paths, token] }, index: ctx.index };
}

function readValueFlag(ctx) {
  const argv = ctx.argv;
  const next = ctx.index + 1;
  const value = argv[next];
  if (!value || (value.startsWith("-") && value !== "-")) {
    return { state: { error: true }, index: ctx.index };
  }
  if (ctx.token === "--root") return { state: { root: value }, index: next };
  if (ctx.token === "--config") return { state: { configPath: value }, index: next };
  return { state: { pathsFile: value }, index: next };
}

function blankArgs() {
  return {
    root: "",
    configPath: "",
    pathsFile: "",
    paths: [],
    forceFull: false,
    json: false,
    help: false,
    error: false,
  };
}

function unique(values) {
  return [...new Set(values)];
}

function badInput(message) {
  const err = new Error(message);
  err.code = EXIT_BAD;
  return err;
}

function defaultIo() {
  return {
    cwd: () => process.cwd(),
    stdout: process.stdout,
    stderr: process.stderr,
    readStdin: () => readFileSync(0, "utf8"),
  };
}

const entry = process.argv[1] ? realpathSync(resolve(process.argv[1])) : "";
const self = realpathSync(fileURLToPath(import.meta.url));
if (entry === self) process.exit(main(process.argv.slice(2)));
