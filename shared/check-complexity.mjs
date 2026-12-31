#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { exitUsage } from "./exit-usage.mjs";
import { listSourceFiles } from "./list-source-files.mjs";
import {
  DEFAULT_THRESHOLDS,
  FILE_LINES_HARD,
  FILE_LINES_WARN,
  analyzeRepo,
  collectChurn,
} from "./check-complexity_report.mjs";
import {
  DEFAULT_CHURN,
  DEFAULT_DEPTH,
  DEFAULT_TOP,
  loadConfig,
  parseArgs,
} from "./check-complexity_config.mjs";

const EXIT_OK = 0;
const EXIT_THRESHOLDS = 1;

const USAGE = `Usage: check-complexity.mjs [options]
Complexity hotspot report: lines, branches, tests, folder rollups.

Options:
  --root <dir>       Scan root (repeatable; default .)
  --include <glob>   Include glob (repeatable; default source extensions)
  --exclude <glob>   Exclude glob (repeatable; defaults skip node_modules, .git, build dirs)
  --config <file>    JSON config (default .ai/complexity.json when present)
  --depth <n>        Folder rollup depth (default ${DEFAULT_DEPTH})
  --top <n>          Hotspot table size (default ${DEFAULT_TOP})
  --churn <n>        Recent commits for churn (default ${DEFAULT_CHURN}; 0 disables)
  --strict           Exit 1 when any threshold is exceeded
  --json             Full machine output
  -h, --help         Show this help

Thresholds (config.thresholds or defaults): file_lines ${DEFAULT_THRESHOLDS.file_lines}
(file size floors in clean-code.md: warn ${FILE_LINES_WARN}, hard ${FILE_LINES_HARD}),
file_branches ${DEFAULT_THRESHOLDS.file_branches}, function_branches ${DEFAULT_THRESHOLDS.function_branches},
folder_files ${DEFAULT_THRESHOLDS.folder_files}, folder_source_lines ${DEFAULT_THRESHOLDS.folder_source_lines},
tests_per_100_branches ${DEFAULT_THRESHOLDS.tests_per_100_branches}. Unknown config keys fail.

Hotspot score:
| Term | Meaning |
| --- | --- |
| norm_branches | branches / max(branches, file_branches threshold) |
| norm_lines | lines / max(lines, file_lines threshold) |
| test_factor | 1, or min_tests / max(tests_per_100, 1) when below threshold |
| churn_factor | 1 + commits_touching / max_churn when --churn > 0 |
| hotspot_score | norm_branches * norm_lines * test_factor * churn_factor |

Branch scanner limits: not a full parser. Skips line and block comments and string interiors
where feasible. Counts if/elif/for/while/case|when/catch|rescue/&&/||/??/ternary ?.
Shell case arms via ;;. Function branch max is JS/TS/sh only; other languages report null.
Exit: 0 advisory ok, 1 --strict with exceeded thresholds, 2 usage`;

function main(argv, deps = {}) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(EXIT_OK);
  }
  if (args.error) exitUsage(USAGE);
  const repoRoot = (deps.gitRoot || gitRoot)() || process.cwd();
  const config = loadConfig(repoRoot, args);
  const gitRun = deps.gitRun || defaultGitRun;
  const names = listSourceFiles(repoRoot, config);
  const churnMap = collectChurn(repoRoot, names, config.churn, gitRun);
  const report = analyzeRepo(repoRoot, config, { churnMap });
  publish(report, args);
  if (args.strict && report.exceeded.length) process.exit(EXIT_THRESHOLDS);
  process.exit(EXIT_OK);
}

function publish(report, args) {
  if (args.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  writeTable("file hotspots", report.hotspots.files, fileRow);
  writeTable("folder hotspots", report.hotspots.folders, folderRow);
  if (report.exceeded.length) {
    process.stderr.write(`check-complexity: ${report.exceeded.length} threshold flag(s)\n`);
  }
}

function writeTable(title, rows, format) {
  process.stdout.write(`${title}\n`);
  for (const row of rows) process.stdout.write(`${format(row)}\n`);
}

function fileRow(row) {
  const reasons = row.reasons.join(",") || "-";
  return `${row.hotspot_score}\t${row.path}\tlines=${row.lines}\tbranches=${row.branches}\treasons=${reasons}`;
}

function folderRow(row) {
  const reasons = row.reasons.join(",") || "-";
  return `${row.hotspot_score}\t${row.path}\tfiles=${row.files}\tlines=${row.source_lines}\tbranches=${row.branches}\treasons=${reasons}`;
}

function gitRoot() {
  const ran = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (ran.status !== 0) return "";
  return ran.stdout.trim();
}

function defaultGitRun(repoRoot, args) {
  const ran = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 32 * 1024 * 1024,
  });
  if (ran.status !== 0) return "";
  return ran.stdout;
}

const running = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (running) main(process.argv.slice(2));

export { main, USAGE, EXIT_OK, EXIT_THRESHOLDS, DEFAULT_THRESHOLDS };
