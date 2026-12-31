import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { exitUsage } from "./exit-usage.mjs";
import { parseJson } from "./parse-json.mjs";
import { applyGraphConfig, defaultExtensions } from "./code-graph_config.mjs";

const DEFAULT_CONFIG = ".ai/stability.json";
const ARCHITECTURE_CONFIG = ".ai/architecture.json";
const PACK_ARCHITECTURE = "shared/architecture.json";
const DEFAULT_INCLUDE = includeFrom(defaultExtensions());
const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/vendor/**",
  "**/.git/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.public-ai/**",
];
const DEFAULTS = {
  unit: "folder",
  depth: 2,
  margin: 0.1,
  hub_ca: 8,
  hub_ce: 8,
};
const UNITS = new Set(["file", "folder", "group"]);
const TOP_KEYS = new Set([
  "unit",
  "depth",
  "margin",
  "hub_ca",
  "hub_ce",
  "include",
  "exclude",
  "roots",
  "languages",
  "extensions",
]);

export function loadStabilityConfig(repoRoot, args) {
  const file = resolveConfigPath(repoRoot, args.config, DEFAULT_CONFIG);
  const raw = file ? readConfigObject(file) : {};
  const unit = pickUnit(args.unit, raw.unit);
  const roots = pickList(args.roots, raw.roots, ["."]);
  const graph = applyGraphConfig(raw, "check-stability");
  return {
    roots,
    include: withLinksInclude(pickList(args.include, raw.include, includeFrom(graph.extensions)), args.links),
    exclude: pickList(args.exclude, raw.exclude, DEFAULT_EXCLUDE),
    languages: graph.languages,
    extensions: graph.extensions,
    unit,
    depth: intOr({ cli: args.depth, file: raw.depth, fallback: DEFAULTS.depth, name: "depth", min: 1 }),
    margin: numberOr({ cli: args.margin, file: raw.margin, fallback: DEFAULTS.margin, name: "margin" }),
    hub_ca: intOr({ cli: args.hub_ca, file: raw.hub_ca, fallback: DEFAULTS.hub_ca, name: "hub_ca", min: 0 }),
    hub_ce: intOr({ cli: args.hub_ce, file: raw.hub_ce, fallback: DEFAULTS.hub_ce, name: "hub_ce", min: 0 }),
    links: Boolean(args.links),
    groups: unit === "group" ? loadGroups(repoRoot, roots) : [],
    configPath: file,
  };
}

export {
  DEFAULT_CONFIG,
  DEFAULT_INCLUDE,
  DEFAULT_EXCLUDE,
  DEFAULTS,
  ARCHITECTURE_CONFIG,
  PACK_ARCHITECTURE,
};

function resolveConfigPath(repoRoot, explicit, fallbackName) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, fallbackName);
  return existsSync(fallback) ? fallback : "";
}

function readConfigObject(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    exitUsage(`check-stability: bad config ${file}`);
  }
  rejectUnknown(parsed, TOP_KEYS, "config");
  return parsed;
}

function loadGroups(repoRoot, roots) {
  const file = findArchitectureFile(repoRoot, roots);
  if (!file) {
    exitUsage(`check-stability: group unit needs ${ARCHITECTURE_CONFIG} with groups[].paths`);
  }
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.groups)) {
    exitUsage(`check-stability: architecture config must define groups array`);
  }
  return parsed.groups.map((group, index) => asGroup(group, index));
}

function findArchitectureFile(repoRoot, roots) {
  const candidates = [];
  for (const root of roots || []) {
    const abs = resolve(repoRoot, root);
    candidates.push(resolve(abs, ARCHITECTURE_CONFIG));
    candidates.push(resolve(abs, "architecture.json"));
  }
  candidates.push(resolve(repoRoot, ARCHITECTURE_CONFIG));
  candidates.push(resolve(repoRoot, PACK_ARCHITECTURE));
  return candidates.find((path) => existsSync(path)) || "";
}

function asGroup(item, index) {
  if (!item || typeof item !== "object") {
    exitUsage(`check-stability: groups[${index}] must be an object`);
  }
  if (typeof item.name !== "string" || !item.name) {
    exitUsage(`check-stability: groups[${index}].name must be a non-empty string`);
  }
  if (!Array.isArray(item.paths) || !item.paths.length || item.paths.some((p) => typeof p !== "string")) {
    exitUsage(`check-stability: groups[${index}].paths must be a non-empty string array`);
  }
  return { name: item.name, paths: item.paths };
}

function pickUnit(cli, file) {
  const value = cli || file || DEFAULTS.unit;
  if (!UNITS.has(value)) exitUsage("check-stability: unit must be file|folder|group");
  return value;
}

function withLinksInclude(include, links) {
  if (!links) return include;
  if (include.some((pattern) => pattern.includes("md"))) return include;
  return [...include, "**/*.md"];
}

function intOr(job) {
  const value = pickNumber(job);
  if (!Number.isInteger(value) || value < job.min) {
    exitUsage(`check-stability: ${job.name} must be an integer >= ${job.min}`);
  }
  return value;
}

function numberOr(job) {
  const value = pickNumber(job);
  if (typeof value !== "number" || Number.isNaN(value) || value < 0) {
    exitUsage(`check-stability: ${job.name} must be a number >= 0`);
  }
  return value;
}

function pickNumber(job) {
  if (job.cli != null && job.cli !== "") return Number(job.cli);
  if (job.file != null) return job.file;
  return job.fallback;
}

function rejectUnknown(object, allowed, label) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) exitUsage(`check-stability: unknown ${label} key ${key}`);
  }
}

function includeFrom(extensions) {
  const bare = extensions.map((ext) => ext.slice(1));
  return [`**/*.{${bare.join(",")}}`];
}

function pickList(cli, file, fallback) {
  if (cli && cli.length) return cli;
  if (Array.isArray(file) && file.length) {
    if (file.some((item) => typeof item !== "string")) {
      exitUsage("check-stability: list values must be strings");
    }
    return file;
  }
  return fallback;
}
