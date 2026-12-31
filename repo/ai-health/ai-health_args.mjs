import { EXIT_USAGE } from "./ai-health_const.mjs";

export function parseArgs(argv) {
  const args = emptyArgs();
  for (let i = 0; i < argv.length; i += 1) {
    const step = takeArg(args, argv, i);
    if (step.error) return { error: true };
    i = step.index;
  }
  if (noMode(args)) args.report = true;
  return args;
}

export function usageText() {
  return [
    "Usage: ai-health.mjs [--ci|--report|--canary|--collect|--batch|--sweep] [--root DIR] [--home DIR]",
    "  [--logs DIR] [--wired FILE] [--json] [--post] [--dry-run] [--depth N] [--slug PATH] [--grade N] [--tag TAG] [--session ID] [-h|--help]",
    "  --ci       hard fail on layer 1 wiring, catalog, links, reachability",
    "  --report   advisory report (default)",
    "  --canary   live CLI canary; skip when a CLI is absent",
    "  --collect  append one sampled marker to the local cache",
    "  --batch    weekly report; --post posts only when AI_HEALTH_POST=1",
    "  --sweep    full-repo health sweep; writes repo-health.json; issue update unless --dry-run",
    "  --dry-run  with --sweep: run checks and write JSON; skip issue writes",
    "  --depth N  with --sweep: folder metric depth cap (default 3)",
    "Exit: 0 ok, 1 --ci or canary fail, 2 usage; --sweep stays 0 unless the sweep itself crashes",
  ].join("\n");
}

export function failUsage() {
  process.stderr.write(`${usageText()}\n`);
  process.exit(EXIT_USAGE);
}

function emptyArgs() {
  return {
    ci: false,
    report: false,
    canary: false,
    collect: false,
    batch: false,
    sweep: false,
    post: false,
    dryRun: false,
    depth: "",
    json: true,
    root: "",
    home: "",
    logs: "",
    wired: "",
    slug: "",
    grade: "",
    tag: "",
    session: "",
    help: false,
    error: false,
  };
}

function takeArg(args, argv, index) {
  const arg = argv[index];
  if (arg === "-h" || arg === "--help") return writeFlag(args, "help", index);
  if (arg === "--ci") return writeFlag(args, "ci", index);
  if (arg === "--report") return writeFlag(args, "report", index);
  if (arg === "--canary") return writeFlag(args, "canary", index);
  if (arg === "--collect") return writeFlag(args, "collect", index);
  if (arg === "--batch") return writeFlag(args, "batch", index);
  if (arg === "--sweep") return writeFlag(args, "sweep", index);
  if (arg === "--post") return writeFlag(args, "post", index);
  if (arg === "--dry-run") return writeFlag(args, "dryRun", index);
  if (arg === "--json") return writeFlag(args, "json", index);
  if (VALUE_FLAGS.includes(arg)) return writeArgValue({ args, argv, index, key: arg.slice(2) });
  return { error: true, index };
}

function writeFlag(args, key, index) {
  args[key] = true;
  return { error: false, index };
}

function writeArgValue(job) {
  const value = job.argv[job.index + 1];
  if (!value) return { error: true, index: job.index };
  job.args[job.key] = value;
  return { error: false, index: job.index + 1 };
}

function noMode(args) {
  return !args.ci && !args.report && !args.canary && !args.collect && !args.batch && !args.sweep;
}

const VALUE_FLAGS = ["--root", "--home", "--logs", "--wired", "--slug", "--grade", "--tag", "--session", "--depth"];
