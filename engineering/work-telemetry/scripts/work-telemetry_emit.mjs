#!/usr/bin/env node
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  EXIT_OK,
  EXIT_USAGE,
  fail,
  flagValue,
  readStdin,
  validateEvent,
} from "./work-telemetry_lib.mjs";

const USAGE = [
  "Usage: node work-telemetry_emit.mjs --file <events.jsonl> [--event <json>]",
  "Validates one event, fills UTC ISO ts when omitted, appends one JSONL line.",
  "Event JSON comes from --event or stdin.",
  "",
].join("\n");

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    process.exit(EXIT_OK);
  }
  const raw = args.eventText ? parseJson(args.eventText) : parseJson(await readStdinOrFail());
  const event = validateEvent(raw);
  appendEvent(args.file, event);
  process.stdout.write(JSON.stringify(event) + "\n");
}

function parseArgs(argv) {
  let state = { help: false, file: "", eventText: "" };
  for (let index = 0; index < argv.length; ) {
    const step = readEmitArg(argv, index);
    state = { ...state, ...step.patch };
    index = step.next + 1;
  }
  if (!state.help && !state.file) fail("Missing --file", EXIT_USAGE);
  return state;
}

function readEmitArg(argv, index) {
  const arg = argv[index];
  if (arg === "-h" || arg === "--help") return { next: index, patch: { help: true } };
  if (arg === "--file") return { next: index + 1, patch: { file: flagValue(argv, index) } };
  if (arg === "--event") return { next: index + 1, patch: { eventText: flagValue(argv, index) } };
  fail("Unexpected argument: " + arg, EXIT_USAGE);
}

async function readStdinOrFail() {
  const text = await readStdin();
  if (!text.trim()) fail("Missing event JSON on stdin", EXIT_USAGE);
  return text;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    fail("Invalid event JSON: " + err.message, EXIT_USAGE);
  }
}

function appendEvent(file, event) {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, JSON.stringify(event) + "\n", "utf8");
}

main();
