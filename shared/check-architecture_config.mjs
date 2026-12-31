import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { exitUsage } from "./exit-usage.mjs";
import { parseJson } from "./parse-json.mjs";
import { applyGraphConfig, defaultExtensions } from "./code-graph_config.mjs";

const DEFAULT_CONFIG = ".ai/architecture.json";
const DEFAULT_INCLUDE = includeFrom(defaultExtensions());
const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/vendor/**",
  "**/.git/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.public-ai/**",
  "**/tests/fixtures/**",
];
const DEFAULT_RULES = {
  max_loose_shared: 20,
  min_cohesion: 0.5,
  together_threshold: 0.8,
  single_user_ok: [],
};
const DEFAULT_EDGES = { import: true, link: true };
const GROUP_KINDS = new Set(["part", "feature-group", "feature", "entry"]);
const TOP_KEYS = new Set([
  "groups",
  "rules",
  "exclude",
  "include",
  "roots",
  "edges",
  "advisory",
  "languages",
  "extensions",
]);
const RULE_KEYS = new Set(["max_loose_shared", "min_cohesion", "together_threshold", "single_user_ok"]);
const GROUP_KEYS = new Set(["name", "paths", "layer", "kind"]);
const EDGE_KEYS = new Set(["import", "link"]);

export function loadArchitectureConfig(repoRoot, args) {
  const file = resolveConfigPath(repoRoot, args.config);
  const raw = file ? readConfigObject(file) : {};
  const graph = applyGraphConfig(raw, "check-architecture");
  return {
    roots: pickList(args.roots, raw.roots, ["."]),
    include: pickList(args.include, raw.include, includeFrom(graph.extensions)),
    exclude: pickList(args.exclude, raw.exclude, DEFAULT_EXCLUDE),
    languages: graph.languages,
    extensions: graph.extensions,
    groups: asGroups(raw.groups),
    rules: asRules(raw.rules),
    edges: asEdges(raw.edges),
    advisory: Boolean(raw.advisory),
    configPath: file,
  };
}

function includeFrom(extensions) {
  const bare = extensions.map((ext) => ext.slice(1));
  return [`**/*.{${bare.join(",")}}`, "**/*.md"];
}

export { DEFAULT_CONFIG, DEFAULT_INCLUDE, DEFAULT_EXCLUDE, DEFAULT_RULES, DEFAULT_EDGES };

function resolveConfigPath(repoRoot, explicit) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, DEFAULT_CONFIG);
  return existsSync(fallback) ? fallback : "";
}

function readConfigObject(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    exitUsage(`check-architecture: bad config ${file}`);
  }
  rejectUnknown(parsed, TOP_KEYS, "config");
  return parsed;
}

function asGroups(value) {
  if (value == null) return [];
  if (!Array.isArray(value)) exitUsage("check-architecture: groups must be an array");
  return value.map((item, index) => asGroup(item, index));
}

function asGroup(item, index) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    exitUsage(`check-architecture: groups[${index}] must be an object`);
  }
  rejectUnknown(item, GROUP_KEYS, `groups[${index}]`);
  if (typeof item.name !== "string" || !item.name) {
    exitUsage(`check-architecture: groups[${index}].name must be a non-empty string`);
  }
  if (!Array.isArray(item.paths) || !item.paths.length || item.paths.some((p) => typeof p !== "string")) {
    exitUsage(`check-architecture: groups[${index}].paths must be a non-empty string array`);
  }
  if (!Number.isInteger(item.layer)) {
    exitUsage(`check-architecture: groups[${index}].layer must be an integer`);
  }
  if (!GROUP_KINDS.has(item.kind)) {
    exitUsage(`check-architecture: groups[${index}].kind must be part|feature-group|feature|entry`);
  }
  return { name: item.name, paths: item.paths, layer: item.layer, kind: item.kind };
}

function asRules(value) {
  if (value == null) return { ...DEFAULT_RULES, single_user_ok: [] };
  if (typeof value !== "object" || Array.isArray(value)) {
    exitUsage("check-architecture: rules must be an object");
  }
  rejectUnknown(value, RULE_KEYS, "rules");
  return {
    max_loose_shared: intOr(value.max_loose_shared, DEFAULT_RULES.max_loose_shared, "max_loose_shared"),
    min_cohesion: ratioOr(value.min_cohesion, DEFAULT_RULES.min_cohesion, "min_cohesion"),
    together_threshold: ratioOr(value.together_threshold, DEFAULT_RULES.together_threshold, "together_threshold"),
    single_user_ok: stringListOr(value.single_user_ok, []),
  };
}

function asEdges(value) {
  if (value == null) return { ...DEFAULT_EDGES };
  if (typeof value !== "object" || Array.isArray(value)) {
    exitUsage("check-architecture: edges must be an object");
  }
  rejectUnknown(value, EDGE_KEYS, "edges");
  return {
    import: boolOr(value.import, true, "edges.import"),
    link: boolOr(value.link, true, "edges.link"),
  };
}

function rejectUnknown(object, allowed, label) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) exitUsage(`check-architecture: unknown ${label} key ${key}`);
  }
}

function intOr(value, fallback, name) {
  if (value == null) return fallback;
  if (!Number.isInteger(value) || value < 0) exitUsage(`check-architecture: ${name} must be a non-negative integer`);
  return value;
}

function ratioOr(value, fallback, name) {
  if (value == null) return fallback;
  if (typeof value !== "number" || value < 0 || value > 1) {
    exitUsage(`check-architecture: ${name} must be a number between 0 and 1`);
  }
  return value;
}

function boolOr(value, fallback, name) {
  if (value == null) return fallback;
  if (typeof value !== "boolean") exitUsage(`check-architecture: ${name} must be a boolean`);
  return value;
}

function stringListOr(value, fallback) {
  if (value == null) return fallback;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage("check-architecture: single_user_ok must be a string array");
  }
  return value;
}

function pickList(cli, file, fallback) {
  if (cli && cli.length) return cli;
  if (Array.isArray(file) && file.length) {
    if (file.some((item) => typeof item !== "string")) {
      exitUsage("check-architecture: list values must be strings");
    }
    return file;
  }
  return fallback;
}
