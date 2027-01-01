#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const USAGE = `Usage: derive-evidence.mjs [--projects DIR] [--exclude-session ID]... [--root DIR]
Counts how often this repo's checks failed or passed in Claude Code session transcripts, and summarizes git history.
Writes evidence.json beside this script. Counts only: no commands, paths, or output text are stored.
  --projects DIR        transcript root (default: ~/.claude/projects)
  --exclude-session ID  skip one session id (repeatable); use it for the session that builds the deck
  --root DIR            repo root for git history (default: git toplevel of this script)
Run set: Bash tool calls whose working directory is Public-AI or one of its clones, deduped by tool_use id.
Check runs: a command that executes the script and no other known check (maintainer-only checks count as known, so combined calls are excluded).
Checks counted: the ones an adopter gets (clean-code, docs lint, link check).
Failed: the check's own failure text is in the output. Passed: no failure text and no error.
Unclear: errored without that text (other segment, denied, interrupted); excluded from runs.`;

const REPO_DIR = /\/code\/(Public-AI|pir-public-ai|public-ai-deck-work)(\/|$)/;
const CHECKS = [
  { name: "code-quality-check.sh", label: "Clean-code check", failure: /: ERROR \[/, skipArgs: /--list-rules|-h\b|--help/ },
  { name: "lint-docs.sh", label: "Docs lint", failure: /"violations":\[\{/ },
  { name: "check-links.sh", label: "Link check", failure: /^check-links: .* -> /m },
];
const MAINTAINER_SCRIPTS = ["check-privacy.sh", "check-skill-catalog.sh", "check-languages.sh", "deck-lint.mjs"];
const INTERPRETERS = ["bash", "sh", "node"];

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
const isoDay = timestamp => timestamp.slice(0, 10);
const unquote = text => text.replace(/^["']|["']$/g, "");
const resultText = content => (typeof content === "string" ? content : (content || []).map(part => part.text || "").join("\n"));

function transcriptFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return transcriptFiles(path);
    return entry.name.endsWith(".jsonl") ? [path] : [];
  });
}

function parsedLines(file) {
  return readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap(line => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

function blocksOf(entry, type) {
  const content = entry.message && entry.message.content;
  return Array.isArray(content) ? content.filter(block => block.type === type) : [];
}

function pairedRuns(file) {
  const calls = new Map();
  const runs = [];
  for (const entry of parsedLines(file)) {
    if (entry.type === "assistant") blocksOf(entry, "tool_use").filter(block => block.name === "Bash").forEach(block => calls.set(block.id, { id: block.id, command: block.input.command || "", cwd: entry.cwd || "", timestamp: entry.timestamp, session: entry.sessionId }));
    if (entry.type === "user") blocksOf(entry, "tool_result").filter(block => calls.has(block.tool_use_id)).forEach(block => runs.push({ ...calls.get(block.tool_use_id), isError: Boolean(block.is_error), text: resultText(block.content) }));
  }
  return runs;
}

function splitCd(command) {
  const match = command.trim().match(/^cd\s+("[^"]+"|'[^']+'|\S+)\s*&&\s*([\s\S]*)$/);
  if (!match) return { dir: null, rest: command.trim() };
  return { dir: unquote(match[1]).replace(/^~/, homedir()), rest: match[2] };
}

function segmentsOf(command) {
  return command.replace(/2>&1/g, "").split(/&&|\|\||[;|\n]/).map(part => part.trim()).filter(Boolean);
}

function workingDir(run) {
  const { dir } = splitCd(run.command);
  const gitDir = run.command.match(/\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/);
  return dir || (gitDir && unquote(gitDir[1]).replace(/^~/, homedir())) || run.cwd;
}

function invocationOf(segment) {
  const tokens = segment.split(/\s+/).filter(token => !/^\w+=\S*$/.test(token));
  const words = INTERPRETERS.includes(tokens[0]) ? tokens.slice(1) : tokens;
  if (words.length === 0) return null;
  return { file: unquote(words[0]).split("/").pop(), args: words.slice(1).join(" ") };
}

function knownInvocations(run) {
  const { rest } = splitCd(run.command);
  return segmentsOf(rest).map(invocationOf).filter(call => call && (MAINTAINER_SCRIPTS.includes(call.file) || CHECKS.some(check => check.name === call.file)));
}

function status(run, failure) {
  if (failure.test(run.text)) return "failed";
  return run.isError ? "unclear" : "passed";
}

function summarize(label, runs) {
  const counted = runs.filter(run => run.status !== "unclear");
  const days = counted.map(run => isoDay(run.timestamp)).sort();
  return {
    label,
    runs: counted.length,
    caught: counted.filter(run => run.status === "failed").length,
    passedClean: counted.filter(run => run.status === "passed").length,
    unclear: runs.length - counted.length,
    firstDay: days[0] || null,
    lastDay: days[days.length - 1] || null,
  };
}

function checkRuns(runs, check) {
  const matching = runs.filter(run => {
    const calls = knownInvocations(run);
    const call = calls[0];
    return calls.length === 1 && call.file === check.name && !(check.skipArgs && check.skipArgs.test(call.args));
  });
  return matching.map(run => ({ ...run, status: status(run, check.failure) }));
}

function collectRuns(projects, excluded) {
  const seen = new Set();
  return transcriptFiles(projects).flatMap(pairedRuns).filter(run => {
    if (seen.has(run.id) || excluded.includes(run.session)) return false;
    seen.add(run.id);
    return REPO_DIR.test(workingDir(run));
  });
}

export function countChangePaths(bodies) {
  const counts = { fast: 0, full: 0 };
  for (const body of bodies) {
    const hit = String(body).match(/^Change-Path:\s*(fast|full)\s*$/im);
    if (!hit) continue;
    counts[hit[1].toLowerCase()] += 1;
  }
  return counts;
}

function gitHistory(root) {
  const rows = git(root, "log", "--format=%cs%x09%s").split("\n").filter(Boolean).map(line => line.split("\t"));
  const type = subject => (subject.match(/^([a-z]+)(\([^)]*\))?!?:/) || [])[1] || (/^Merge/.test(subject) ? "merge" : "other");
  const byType = rows.reduce((acc, [, subject]) => ({ ...acc, [type(subject)]: (acc[type(subject)] || 0) + 1 }), {});
  const days = rows.map(([day]) => day).sort();
  const bodies = git(root, "log", "--format=%B%x00").split("\0").filter(Boolean);
  return {
    commit: git(root, "rev-parse", "HEAD").trim(),
    commits: rows.length,
    firstDay: days[0],
    lastDay: days[days.length - 1],
    activeDays: new Set(days).size,
    byType: Object.fromEntries(Object.entries(byType).sort(([a], [b]) => a.localeCompare(b))),
    reverts: rows.filter(([, subject]) => /^revert/i.test(subject)).length,
    changePaths: countChangePaths(bodies),
  };
}

function overallWindow(summaries) {
  const days = summaries.flatMap(item => [item.firstDay, item.lastDay]).filter(Boolean).sort();
  return { firstDay: days[0], lastDay: days[days.length - 1] };
}

function parseArgs(argv) {
  const here = dirname(fileURLToPath(import.meta.url));
  const valueOf = flag => argv.flatMap((arg, index) => (arg === flag ? [argv[index + 1]] : []));
  return {
    projects: valueOf("--projects")[0] || join(homedir(), ".claude", "projects"),
    excluded: valueOf("--exclude-session"),
    root: valueOf("--root")[0] || git(here, "rev-parse", "--show-toplevel").trim(),
    help: argv.includes("-h") || argv.includes("--help"),
  };
}

function main(argv) {
  const options = parseArgs(argv);
  if (options.help) return console.log(USAGE);
  const runs = collectRuns(options.projects, options.excluded);
  const summaries = CHECKS.map(check => summarize(check.label, checkRuns(runs, check)));
  const evidence = {
    parameters: { excludedSessions: options.excluded.length, dedupe: "tool_use id", repoPattern: "Public-AI, pir-public-ai, public-ai-deck-work" },
    bashRunsInRepo: runs.length,
    sessions: new Set(runs.map(run => run.session)).size,
    window: overallWindow(summaries),
    checks: summaries,
    gitHistory: gitHistory(options.root),
  };
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence, null, 2));
}

function ranAsCli() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (ranAsCli()) main(process.argv.slice(2));
