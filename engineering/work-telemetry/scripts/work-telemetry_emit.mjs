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
  const state = { help: false, file: "", eventText: "" };
  for (let index = 0; index < argv.length; index += 1) {
    index = takeEmitArg(state, argv, index);
  }
  if (!state.help && !state.file) fail("Missing --file", EXIT_USAGE);
  return state;
}

function takeEmitArg(state, argv, index) {
  const arg = argv[index];
  if (arg === "-h" || arg === "--help") {
    state.help = true;
    return index;
  }
  if (arg === "--file") {
    state.file = flagValue(argv, index);
    return index + 1;
  }
  if (arg === "--event") {
    state.eventText = flagValue(argv, index);
    return index + 1;
  }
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
