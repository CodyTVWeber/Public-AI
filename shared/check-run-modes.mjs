#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gitRoot } from "./git-root.mjs";
import { isAppRepo } from "./check-run-modes_detect.mjs";

const PRESETS = ["preview", "preview-mock", "dev", "dev-mock", "debug", "debug-mock", "chaos"];
const ACTIONS = ["stop", "status", "logs", "reset", "journeys"];
const ENGINE = "run/run.sh";
const README_CHECKS = [
  { id: "prerequisites", re: /prerequisites?/i },
  { id: "run/dev-mock", re: /run\/dev-mock/ },
  { id: "run/preview", re: /run\/preview(?!-)/ },
  { id: "confirm", re: /confirm|verify|look for|healthy/i },
  { id: "simple-change", re: /simple change|make a change|see the change|see a change/i },
  { id: "stop", re: /\brun\/stop\b|\bstop\b/i },
  { id: "reset", re: /\brun\/reset\b|\breset\b/i },
];

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.error) {
    printHelp(true);
    process.exit(2);
  }
  const root = args.root || gitRoot() || process.cwd();
  if (!isAppRepo(root)) process.exit(0);
  const findings = [...missingRunFiles(root), ...readmeGaps(root)];
  if (findings.length === 0) process.exit(0);
  for (const line of findings) console.error(`check-run-modes: ${line}`);
  process.exit(1);
}

function parseArgs(argv) {
  let root = null;
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") return { help: true };
    if (token.startsWith("-") && token !== "--root") return { error: true };
    if (token !== "--root") return { error: true };
    const value = argv[++i];
    if (!value || value.startsWith("-")) return { error: true };
    root = value;
  }
  return { root };
}

function printHelp(toErr = false) {
  const text = `Usage: check-run-modes.sh [--root DIR]

App repos (server or UI present) must ship run/run.sh, the run-mode presets and
actions (including run/journeys), and a human-first README boot section
(shared/run-modes.md). Libraries and pure CLIs are exempt. Exit: 0 clean, 1
missing pieces, 2 usage
`;
  (toErr ? console.error : console.log)(text);
}

function missingRunFiles(root) {
  const findings = [];
  if (!isExecutable(join(root, ENGINE))) findings.push(`missing executable ${ENGINE}`);
  for (const name of PRESETS) {
    if (!isExecutable(join(root, "run", name))) findings.push(`missing preset run/${name}`);
  }
  for (const name of ACTIONS) {
    if (!isExecutable(join(root, "run", name))) findings.push(`missing action run/${name}`);
  }
  return findings;
}

function readmeGaps(root) {
  const path = join(root, "README.md");
  if (!existsSync(path)) return ["README.md missing boot and verify section"];
  const text = readFileSync(path, "utf8");
  const missing = README_CHECKS.filter((row) => !row.re.test(text)).map((row) => row.id);
  if (missing.length === 0) return [];
  return [`README.md missing boot and verify pieces: ${missing.join(", ")}`];
}

function isExecutable(path) {
  if (!existsSync(path)) return false;
  try {
    const mode = statSync(path).mode;
    return (mode & 0o111) !== 0;
  } catch {
    return false;
  }
}

main(process.argv.slice(2));
