#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { boundMs, infer } from "./work-telemetry_infer_core.mjs";
import {
  DEFAULTS,
  EXIT_OK,
  EXIT_USAGE,
  fail,
  flagValue,
  parseJsonl,
  readStdin,
} from "./work-telemetry_lib.mjs";

const USAGE = [
  "Usage: node work-telemetry_infer.mjs [--file <events.jsonl>] [options]",
  "Reads JSONL from --file or stdin. Prints human/ai rollups as JSON.",
  "",
  "Options:",
  "  --from ISO --to ISO --project NAME --work-id ID",
  "  --bridge-gap-min N   (default " + DEFAULTS.bridgeGapMin + ")",
  "  --pad-before-min N   (default " + DEFAULTS.padBeforeMin + ")",
  "  --pad-after-min N    (default " + DEFAULTS.padAfterMin + ")",
  "  --min-burst-min N    (default " + DEFAULTS.minBurstMin + ")",
  "  -h, --help",
  "",
].join("\n");

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    process.exit(EXIT_OK);
  }
  const text = args.file ? readText(args.file) : await readStdin();
  const out = infer(parseJsonl(text), toConfig(args));
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
}

function toConfig(args) {
  return {
    ...DEFAULTS,
    bridgeGapMin: args.bridgeGapMin,
    padBeforeMin: args.padBeforeMin,
    padAfterMin: args.padAfterMin,
    minBurstMin: args.minBurstMin,
    from: args.from,
    to: args.to,
    project: args.project,
    workId: args.workId,
    fromMs: boundMs(args.from, "--from"),
    toMs: boundMs(args.to, "--to"),
  };
}

function parseArgs(argv) {
  const state = {
    help: false,
    file: "",
    from: "",
    to: "",
    project: "",
    workId: "",
    bridgeGapMin: DEFAULTS.bridgeGapMin,
    padBeforeMin: DEFAULTS.padBeforeMin,
    padAfterMin: DEFAULTS.padAfterMin,
    minBurstMin: DEFAULTS.minBurstMin,
  };
  for (let index = 0; index < argv.length; index += 1) {
    index = applyArg(state, argv, index);
  }
  return state;
}

function applyArg(state, argv, index) {
  const arg = argv[index];
  if (arg === "-h" || arg === "--help") {
    state.help = true;
    return index;
  }
  const taken = STRING_FLAGS[arg];
  if (taken) {
    state[taken] = flagValue(argv, index);
    return index + 1;
  }
  const number = NUMBER_FLAGS[arg];
  if (number) {
    state[number] = parseMinutes(flagValue(argv, index), arg);
    return index + 1;
  }
  fail("Unexpected argument: " + arg, EXIT_USAGE);
}

function parseMinutes(raw, label) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) fail(label + " must be a non-negative number", EXIT_USAGE);
  return value;
}

function readText(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (err) {
    fail("Cannot read " + file + ": " + err.message, EXIT_USAGE);
  }
}

const STRING_FLAGS = Object.freeze({
  "--file": "file",
  "--from": "from",
  "--to": "to",
  "--project": "project",
  "--work-id": "workId",
});

const NUMBER_FLAGS = Object.freeze({
  "--bridge-gap-min": "bridgeGapMin",
  "--pad-before-min": "padBeforeMin",
  "--pad-after-min": "padAfterMin",
  "--min-burst-min": "minBurstMin",
});

main();
