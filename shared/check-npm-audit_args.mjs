import { loadSupplyChainFile, pickList, pickValue } from "./supply-chain-config.mjs";

const DEFAULT_DIRS = ["."];
const DEFAULT_LEVEL = "high";
const LEVELS = ["low", "moderate", "high", "critical"];

export const USAGE = `Usage: check-npm-audit.mjs [options]
Fail when npm audit finds vulnerabilities at or above a severity level.

Options:
  --dir <path>        Package directory (repeatable; default .)
  --level <level>     low|moderate|high|critical (default high)
  --config <file>     JSON config (default .ai/supply-chain.json when present)
  --json              Machine output
  -h, --help          Show this help

Config keys: lockfiles, min_release_age_days, registry, audit_dirs, audit_level,
first_party. CLI flags override the same keys. Unknown config keys fail.
first_party is used by release-age only.

No ignore lists for audit. Offline registry errors print one skip line and
exit 0.

Exit: 0 clean or skip, 1 at or above threshold, 2 usage`;

export function parseArgs(argv) {
  const args = { dirs: [], level: "", config: "", json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    const stepped = applyArg({ args, argv, index, arg });
    if (stepped < 0) return { error: true };
    index = stepped;
  }
  if (args.level && !LEVELS.includes(args.level)) return { error: true };
  return args;
}

export function mergeConfig(cwd, args) {
  const file = loadSupplyChainFile(cwd, args.config);
  return {
    dirs: pickList({ cli: args.dirs, file: file.audit_dirs, fallback: DEFAULT_DIRS }),
    level: pickValue({
      cli: args.level,
      file: file.audit_level,
      fallback: DEFAULT_LEVEL,
    }),
  };
}

export function levelRank(level) {
  return LEVELS.indexOf(level);
}

function applyArg(ctx) {
  if (ctx.arg === "--dir") return pushList(ctx.args.dirs, ctx.argv, ctx.index);
  if (ctx.arg === "--level") return takeScalar(ctx, "level");
  if (ctx.arg === "--config") return takeScalar(ctx, "config");
  return -1;
}

function pushList(list, argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return -1;
  list.push(value);
  return index + 1;
}

function takeScalar(ctx, key) {
  const value = ctx.argv[ctx.index + 1];
  if (!value || value.startsWith("-")) return -1;
  ctx.args[key] = value;
  return ctx.index + 1;
}

export { LEVELS, DEFAULT_LEVEL, DEFAULT_DIRS };
