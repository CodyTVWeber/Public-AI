import { loadSupplyChainFile, pickList, pickValue } from "./supply-chain-config.mjs";

const DEFAULT_DAYS = 3;
const DEFAULT_REGISTRY = "https://registry.npmjs.org";
const DEFAULT_LOCKFILES = ["package-lock.json"];
const DEFAULT_FIRST_PARTY = ["public-ai-sync"];

export const USAGE = `Usage: check-release-age.mjs [options]
Fail when a third-party lockfile package was published within N days.
First-party packages are exempt (default public-ai-sync; plus config first_party).

Options:
  --lockfile <path>   Lockfile path (repeatable; default package-lock.json)
  --days N            Minimum age in days (default 3)
  --registry <url>    Registry base (default https://registry.npmjs.org)
  --base <ref>        Diff base for offline lockfile change detection
  --config <file>     JSON config (default .ai/supply-chain.json when present)
  --json              Machine output
  -h, --help          Show this help

Config keys: lockfiles, min_release_age_days, registry, audit_dirs, audit_level,
first_party. first_party is exact names and/or scopes (@org/*); merges with the
default public-ai-sync. CLI flags override the same keys except first_party.
Unknown config keys fail. No third-party ignore lists.

No lockfile present → one skip line and exit 0. Offline: probe the registry once.
Unreachable + lockfile change vs --base / GITHUB_BASE_REF (origin/<ref>) /
HEAD~1 → fail closed. Unreachable + unchanged → print one skip line and exit 0.

Exit: 0 pass or skip, 1 violation or error, 2 usage`;

export function parseArgs(argv) {
  const args = {
    lockfiles: [],
    days: "",
    registry: "",
    base: "",
    config: "",
    json: false,
  };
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
  if (args.days !== "" && !/^\d+$/.test(args.days)) return { error: true };
  return args;
}

export function mergeConfig(cwd, args) {
  const file = loadSupplyChainFile(cwd, args.config);
  return {
    lockfiles: pickList({ cli: args.lockfiles, file: file.lockfiles, fallback: DEFAULT_LOCKFILES }),
    days: Number(pickValue({
      cli: args.days,
      file: file.min_release_age_days,
      fallback: DEFAULT_DAYS,
    })),
    registry: pickValue({ cli: args.registry, file: file.registry, fallback: DEFAULT_REGISTRY }),
    first_party: mergeFirstParty(file.first_party),
  };
}

export function isFirstParty(name, patterns) {
  return patterns.some((pattern) => matchesFirstParty(name, pattern));
}

export function resolveBase(cliBase, env) {
  if (cliBase) return cliBase;
  if (env.GITHUB_BASE_REF) return `origin/${env.GITHUB_BASE_REF}`;
  return "HEAD~1";
}

export { DEFAULT_FIRST_PARTY };

function mergeFirstParty(fromFile) {
  const names = new Set(DEFAULT_FIRST_PARTY);
  for (const item of fromFile || []) names.add(item);
  return [...names];
}

function matchesFirstParty(name, pattern) {
  if (pattern.endsWith("/*")) return name.startsWith(`${pattern.slice(0, -1)}`);
  return name === pattern;
}

function applyArg(ctx) {
  if (ctx.arg === "--lockfile") return pushList(ctx.args.lockfiles, ctx.argv, ctx.index);
  if (ctx.arg === "--days") return takeScalar(ctx, "days");
  if (ctx.arg === "--registry") return takeScalar(ctx, "registry");
  if (ctx.arg === "--base") return takeScalar(ctx, "base");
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
