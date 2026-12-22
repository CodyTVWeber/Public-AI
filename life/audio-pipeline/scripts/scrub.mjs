#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { exitUsage as usage } from "../../../shared/exit-usage.mjs";
import { scrubText } from "./scrub_text.mjs";

const DESCRIPTION = `Usage: scrub.mjs [FILE] [-]
Deterministic PII scrubber for transcript text.
Reads FILE, or stdin when FILE is omitted or "-".
Stdout: scrubbed text. Re-running on scrubbed text is a no-op.
Exit: 0 ok, 1 read/scrub failure, 2 usage.`;

function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    console.log(DESCRIPTION);
    return;
  }
  if (args.length > 1) usage(DESCRIPTION);
  const input = loadInput(args[0]);
  process.stdout.write(scrubText(input));
  if (!input.endsWith("\n") && input.length) process.stdout.write("\n");
}

function loadInput(source) {
  try {
    return readInput(source);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
}

function readInput(source) {
  if (!source || source === "-") return readFileSync(0, "utf8");
  return readFileSync(source, "utf8");
}

main();
