import { readFileSync } from "node:fs";

export function parseFileArgs(argv) {
  let state = { help: false, file: "" };
  let index = 0;
  while (index < argv.length) {
    const moved = nextState({ state, argv, index });
    state = moved.state;
    index = moved.index;
  }
  return state;
}

export function readJson(file) {
  if (!file) fail("Missing --file", EXIT_USAGE);
  return parseJson(readText(file), file);
}

function nextState(job) {
  const arg = job.argv[job.index];
  if (arg === "--help" || arg === "-h") return moved({ help: true, file: job.state.file }, job.index + 1);
  if (arg === "--file") return moved({ help: job.state.help, file: requiredValue(job) }, job.index + 2);
  fail("Unexpected argument: " + arg, EXIT_USAGE);
}

function moved(state, index) {
  return { state, index };
}

function requiredValue(job) {
  const value = job.argv[job.index + 1];
  if (!value || value.startsWith("--")) fail("Missing value for " + job.argv[job.index], EXIT_USAGE);
  return value;
}

function readText(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (err) {
    fail("Cannot read " + file + ": " + err.message, EXIT_USAGE);
  }
}

function parseJson(text, file) {
  try {
    return JSON.parse(text);
  } catch (err) {
    fail("Invalid JSON in " + file + ": " + err.message, EXIT_USAGE);
  }
}

function fail(message, code) {
  process.stderr.write(message + "\n");
  process.exit(code);
}

const EXIT_USAGE = 2;
