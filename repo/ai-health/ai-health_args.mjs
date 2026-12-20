import { EXIT_USAGE } from "./ai-health_const.mjs";

export function parseArgs(argv) {
  const args = emptyArgs();
  for (let i = 0; i < argv.length; i += 1) {
    const step = takeArg(args, argv, i);
    if (step.error) return { error: true };
    i = step.index;
  }
  if (!args.ci && !args.report && !args.canary) args.report = true;
  return args;
}

export function usageText() {
  return [
    "Usage: ai-health.mjs [--ci|--report|--canary] [--root DIR] [--home DIR]",
    "  [--logs DIR] [--wired FILE] [--json] [-h|--help]",
    "  --ci       hard fail on layer 1 wiring, catalog, links, reachability",
    "  --report   advisory report (default)",
    "  --canary   live CLI canary; skip when a CLI is absent",
    "Exit: 0 ok, 1 --ci or canary fail, 2 usage",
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
    json: true,
    root: "",
    home: "",
    logs: "",
    wired: "",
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

const VALUE_FLAGS = ["--root", "--home", "--logs", "--wired"];
