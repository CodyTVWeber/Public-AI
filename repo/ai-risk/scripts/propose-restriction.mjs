#!/usr/bin/env node
import { pathToFileURL } from "node:url";

export function proposeRestriction(input) {
  assertInput(input);
  const date = input.date || utcDate();
  const slug = slugOf(input.fingerprint);
  return {
    path: ".ai/risk/restrictions/" + date + "-" + slug + ".yml",
    text: restrictionText(input),
  };
}

function main(argv) {
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  return writeProposal(argv);
}

function writeProposal(argv) {
  try {
    const proposed = proposeRestriction(parseArgs(argv));
    process.stdout.write(JSON.stringify(proposed) + "\n");
    return 0;
  } catch (err) {
    console.error(err.message);
    return 2;
  }
}

function restrictionText(input) {
  const reason = input.reason || input.event + " on " + input.fingerprint;
  const matchPath = input.path || "**";
  return [
    "min_risk: high",
    "reason: " + reason,
    "source: ledger fingerprint " + input.fingerprint,
    "evidence: " + input.event + " " + input.fingerprint,
    "path: " + matchPath,
    "",
  ].join("\n");
}

function assertInput(input) {
  if (!EVENTS.has(input.event)) throw new Error("event must be prod-failure, auto-revert, or previous-fix-failed");
  if (!input.fingerprint) throw new Error("fingerprint is required");
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = FLAGS[argv[i]];
    if (!key) throw new Error(USAGE);
    out[key] = argv[i + 1] || "";
    i += 1;
  }
  return out;
}

function slugOf(fingerprint) {
  const lowered = String(fingerprint).toLowerCase();
  const dashed = lowered.replace(/[^a-z0-9]+/g, "-");
  const slug = dashed.replace(/^-|-$/g, "");
  return slug || "restriction";
}

function utcDate() {
  return new Date().toISOString().slice(0, DATE_LEN);
}

const DATE_LEN = 10;
const EVENTS = new Set(["prod-failure", "auto-revert", "previous-fix-failed"]);
const FLAGS = { "--event": "event", "--fingerprint": "fingerprint", "--path": "path", "--reason": "reason", "--date": "date" };
const USAGE = "Usage: propose-restriction.mjs --event EVENT --fingerprint ID [--path GLOB] [--reason TEXT] [--date YYYY-MM-DD]";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
