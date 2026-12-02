#!/usr/bin/env node
import { UsageError, positiveInt } from "./doc-dry/common.mjs";
import { runHook, runPaths, runStaged } from "./doc-dry/modes.mjs";

const USAGE = `Usage: check-doc-dry.mjs [--k N] [--config FILE] [PATH...]
       check-doc-dry.mjs --staged   (git pre-commit: staged docs against every doc in the repo)
       check-doc-dry.mjs --hook     (Claude Code PostToolUse: reads hook JSON on stdin, checks the edited doc, exit 2 on violation)

Enforces rules/single-source-docs.md on .md and .html files. No PATH: tracked and untracked-not-ignored docs of the git repo.
PATH: files, or directories (compared only within the given set).
Stripped before comparing: front matter, code fences, HTML tags, comments, scripts, styles, link URLs. Then case, punctuation, and whitespace fold.

Rules:
  duplicate       k-word shingle (default k=12) in 2+ files, or twice in one file; reported as spans
  owned-section   heading named in config "owners" appears in a file outside the owner glob
  dry-ok-reason   <!-- dry-ok --> without a reason; it suppresses nothing
Staged and hook modes report only findings touching changed lines (new files: every line).
Escape hatch: <!-- dry-ok: reason --> inside the paragraph (or alone above it) covering a duplicate; either side suppresses the pair.

Config: .doc-dry.json found upward from the first PATH (or cwd), else defaults.
  {"owners": {"Open questions": "docs/**/open-questions.md"}, "ignore": ["glob"], "k": 12}
Always skipped: CHANGELOG*, LICENSE*, node_modules, dist, coverage, generated, __generated__, vendor, .next, .git, .public-ai.

Stdout: JSON {violations:[{rule,file,line,otherFile,otherLine,text,...}]}
Exit: 0 clean, 1 violations, 2 usage or bad config (hook mode: 2 on violation)`;

const RUNNERS = { paths: runPaths, staged: runStaged, hook: runHook };
const HOOK_LIMIT = 10;

process.exitCode = main(process.argv.slice(2));

function main(argv) {
  try {
    return execute(parseArgs(argv));
  } catch (error) {
    return usageFailure(error);
  }
}

function usageFailure(error) {
  if (!(error instanceof UsageError)) throw error;
  console.error(`check-doc-dry: ${error.message}`);
  return 2;
}

function execute(opts) {
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  const report = RUNNERS[opts.mode](opts);
  if (opts.mode === "hook") return reportHook(report);
  console.log(JSON.stringify(report));
  return report.violations.length ? 1 : 0;
}

function reportHook(report) {
  if (!report.violations.length) return 0;
  const lines = report.violations.slice(0, HOOK_LIMIT).map(describe);
  console.error(`doc DRY check failed (rules/single-source-docs.md). Keep each fact in one owner file and link to it:\n${lines.join("\n")}`);
  return 2;
}

function describe(v) {
  const where = v.otherFile ? ` (same text as ${v.otherFile}:${v.otherLine})` : "";
  return `${v.rule} ${v.file}:${v.line}${where}: ${v.detail}`;
}

function parseArgs(argv) {
  const opts = { mode: "paths", paths: [], k: null, config: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--staged" || arg === "--hook") opts.mode = arg.slice(2);
    else if (arg === "--k") opts.k = positiveInt(argv[++i]);
    else if (arg === "--config") opts.config = argv[++i] ?? failWith("--config needs a file");
    else if (arg.startsWith("-")) throw new UsageError(`unknown flag: ${arg}`);
    else opts.paths.push(arg);
  }
  if (opts.mode !== "paths" && opts.paths.length) throw new UsageError("PATH is not allowed with --staged or --hook");
  return opts;
}

function failWith(message) {
  throw new UsageError(message);
}
