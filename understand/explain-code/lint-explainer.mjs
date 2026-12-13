#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";

function main() {
  const file = process.argv[2];
  if (file === "-h" || file === "--help") showUsage();
  if (!file || file.startsWith("-")) failUsage();
  if (!isFile(file)) {
    process.stderr.write(`lint-explainer: no such file: ${file}\n`);
    process.exit(EXIT_USAGE);
  }
  const text = readFileSync(file, "utf8");
  if (!isExplainer(text)) process.exit(EXIT_OK);
  const problems = problemsOf(text);
  if (problems.length === 0) process.exit(EXIT_OK);
  report(file, problems);
  process.exit(EXIT_FAIL);
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function isFile(file) {
  return existsSync(file) && statSync(file).isFile();
}

function isExplainer(text) {
  return text.split("\n").some((line) => EXPLAINER.test(line));
}

function problemsOf(text) {
  const problems = [];
  for (const tok of placeholders(text)) problems.push(`leftover placeholder ${tok}`);
  for (const id of elementIds(text)) {
    if (!idPresent(text, id)) problems.push(`getElementById('${id}') has no matching id`);
  }
  const scripts = scriptProblem(text);
  if (scripts) problems.push(scripts);
  return problems;
}

function placeholders(text) {
  return sortedHits({ text, pattern: PLACEHOLDER, pick: wholeMatch });
}

function elementIds(text) {
  return sortedHits({ text, pattern: ELEMENT_ID, pick: firstGroup });
}

function wholeMatch(match) {
  return match[0];
}

function firstGroup(match) {
  return match[1];
}

function sortedHits(scan) {
  const found = new Set();
  const re = new RegExp(scan.pattern.source, "g");
  for (const line of scan.text.split("\n")) {
    for (const match of line.matchAll(re)) found.add(scan.pick(match));
  }
  return [...found].sort();
}

function idPresent(text, id) {
  const re = new RegExp(idPattern(escapeId(id)));
  return text.split("\n").some((line) => re.test(line));
}

function escapeId(id) {
  return id.replace(ID_META, "\\$&");
}

function idPattern(esc) {
  const q = "[\"']";
  return `\\bid${SPACE}=${SPACE}${q}${esc}${q}|\\.id${SPACE}=${SPACE}${q}${esc}${q}|setAttribute\\(${SPACE}${q}id${q},${SPACE}${q}${esc}${q}`;
}

function scriptProblem(text) {
  const opens = countPattern(text, SCRIPT_OPEN);
  const closes = countPattern(text, SCRIPT_CLOSE);
  if (opens === closes) return "";
  return `unbalanced script tags: ${opens} opening, ${closes} closing`;
}

function countPattern(text, pattern) {
  let total = 0;
  const re = new RegExp(pattern.source, "g");
  for (const line of text.split("\n")) total += [...line.matchAll(re)].length;
  return total;
}

function report(file, problems) {
  const lines = [`lint-explainer: ${file}`];
  for (const problem of problems) lines.push(`  - ${problem}`);
  lines.push("Fix the explainer (see understand/explain-code/explain-code.md, Step 4) and re-check.");
  process.stderr.write(`${lines.join("\n")}\n`);
}

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const EXIT_USAGE = 2;
const SPACE = "[ \\t\\f\\v\\r]*";
const ID_META = /[\][.*^$/]/g;
const EXPLAINER = /runAnimation|FAIL_INDEX|class="item-list"/;
const PLACEHOLDER = /\{\{([A-Z][A-Z0-9_]*)\}\}/;
const ELEMENT_ID = /getElementById\([ \t\f\v\r]*["']([^"']+)["'][ \t\f\v\r]*\)/;
const SCRIPT_OPEN = /<script(?:[ \t\f\v\r]|>|$)/;
const SCRIPT_CLOSE = /<\/script[ \t\f\v\r]*>/;
const USAGE = `Usage: lint-explainer.sh <file.html> | -h|--help

Lints an explain-code HTML explainer:
  - leftover {{TOKEN}} placeholders
  - getElementById('literal') with no matching id="literal" (or .id= / setAttribute('id'))
  - unbalanced <script> / </script> tags
Only files with explainer markers (runAnimation, FAIL_INDEX, class="item-list") are checked.
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/lint-explainer.sh, PostToolUse on Write|Edit).
Exit: 0 ok or not an explainer, 1 check failed, 2 usage`;

main();
