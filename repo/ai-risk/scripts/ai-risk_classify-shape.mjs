#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globMatch, hasImporters, isAddedSource, readDiff } from "./ai-risk_shape-diff.mjs";

export async function classifyFiles(opts) {
  const stack = await loadStack(opts.root);
  const files = opts.files;
  const migrationCount = files.filter((path) => isUpMigration(path, stack.migrationDirs)).length;
  return files.map((path) => classifyOne({ ...opts, path, stack, migrationCount, files }));
}

async function main(argv) {
  const opts = parseArgs(argv);
  const rows = (await classifyFiles(opts)).filter(Boolean);
  process.stdout.write(`${JSON.stringify(rows)}\n`);
}

function parseArgs(argv) {
  const opts = { root: process.cwd(), base: "", files: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") opts.root = argv[++i];
    else if (argv[i] === "--base") opts.base = argv[++i];
    else if (argv[i] === "--") {
      opts.files.push(...argv.slice(i + 1));
      break;
    }
    else opts.files.push(argv[i]);
  }
  return opts;
}

function classifyOne(ctx) {
  if (isProtected(ctx.path, ctx.stack.protectedPathGlobs)) {
    return { path: ctx.path, tier: "high", why: "protected path" };
  }
  const snap = readDiff(ctx);
  if (!snap.text.trim()) return null;
  const shape = shapeOf({ ...ctx, ...snap });
  if (!shape) return null;
  return { path: ctx.path, tier: shape.tier, why: shape.why };
}

function shapeOf(ctx) {
  if (isMigration(ctx.path, ctx.stack.migrationDirs) || isSql(ctx.path)) {
    return migrationShape(ctx);
  }
  if (isAddedSource(ctx) && !hasImporters(ctx)) {
    return { tier: "low", why: "new file with no callers" };
  }
  if (ctx.deleted && !hasImporters(ctx)) {
    return { tier: "low", why: "removed path nothing uses" };
  }
  if (isFlagFlip(ctx.text)) {
    return { tier: "low", why: "flag flip with instant revert" };
  }
  return null;
}

function migrationShape(ctx) {
  const sql = stripSqlComments(ctx.text);
  const high = HIGH_SQL.find(([re]) => re.test(sql));
  if (high) return { tier: "high", why: high[1] };
  if (ctx.migrationCount !== 1) return null;
  if (!hasRollback(ctx)) return null;
  if (/\bCREATE\s+TABLE\b/i.test(sql) && !/\bALTER\s+TABLE\b/i.test(sql)) {
    return { tier: "low", why: "additive table" };
  }
  if (isNullableAdd(sql)) return { tier: "low", why: "nullable column" };
  return null;
}

function isNullableAdd(sql) {
  if (!/\bADD\s+COLUMN\b/i.test(sql)) return false;
  if (/\bNOT\s+NULL\b/i.test(sql) || /\bDEFAULT\b/i.test(sql)) return false;
  return true;
}

function hasRollback(ctx) {
  if (/\b(rollback|down)\b/i.test(ctx.text)) return true;
  return ctx.files.some((path) => path !== ctx.path && /\.down\.sql$/i.test(path));
}

function isProtected(path, globs) {
  if (EXAMPLE_ENV.has(basename(path))) return false;
  const norm = path.replaceAll("\\", "/");
  return globs.some((glob) => globMatch(glob, norm));
}

function isUpMigration(path, dirs) {
  return isMigration(path, dirs) && !/\.down\.sql$/i.test(path);
}

function isMigration(path, dirs) {
  const norm = path.replaceAll("\\", "/").toLowerCase();
  if (dirs.some((dir) => underDir(norm, dir))) return true;
  return MIGRATION_PATH.test(norm);
}

function underDir(norm, dir) {
  const prefix = dir.toLowerCase();
  return norm === prefix || norm.startsWith(`${prefix}/`);
}

function isSql(path) {
  return path.toLowerCase().endsWith(".sql");
}

function isFlagFlip(diff) {
  const lines = changedLines(diff);
  if (lines.length === 0 || lines.length > FLAG_LINE_CAP) return false;
  return lines.every((line) => FLAG_VALUE.test(line) && FLAG_NAME.test(line));
}

function changedLines(diff) {
  return diff.split("\n").filter((line) => CHANGED_LINE.test(line) && !DIFF_HEADER.test(line));
}

function stripSqlComments(text) {
  return text.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

async function loadStack(root) {
  const mod = await loadStackModule(root);
  if (mod) return mod.loadStackPaths(root);
  return stackFromJson(root);
}

async function loadStackModule(root) {
  const candidates = [join(root, "shared/stack-paths.mjs"), join(HERE, "../../../shared/stack-paths.mjs")];
  for (const file of candidates) {
    if (existsSync(file)) return import(pathToFileURL(file).href);
  }
  return null;
}

function stackFromJson(root) {
  const json = join(root, ".ai/stack-paths.json");
  const fallback = { protectedPathGlobs: DEFAULT_PROTECTED, migrationDirs: DEFAULT_MIGRATION_DIRS };
  if (!existsSync(json)) return fallback;
  const raw = JSON.parse(readFileSync(json, "utf8"));
  return {
    protectedPathGlobs: Array.isArray(raw.protectedPathGlobs) ? raw.protectedPathGlobs : DEFAULT_PROTECTED,
    migrationDirs: Array.isArray(raw.migrationDirs) ? raw.migrationDirs : DEFAULT_MIGRATION_DIRS,
  };
}

const HERE = dirname(fileURLToPath(import.meta.url));
const EXAMPLE_ENV = new Set([".env.example", ".env.sample", ".env.template"]);
const FLAG_LINE_CAP = 4;
const DEFAULT_MIGRATION_DIRS = ["db/migrations", "db/migrate", "prisma/migrations"];
const DEFAULT_PROTECTED = [
  "**/.github/**", "**/.gitlab/**", "**/.gitlab-ci.yml", "**/Jenkinsfile", "**/azure-pipelines.yml",
  "**/.githooks/**", "**/.husky/**", "**/lefthook.yml", "**/.pre-commit-config.yaml", "**/.git/hooks/**",
  "**/AGENTS.md", "**/CLAUDE.md", "**/GEMINI.md", "**/.claude/**", "**/.cursor/**", "**/.cursorrules",
  "**/skills/**", "**/SKILL.md", "**/rules/**", "**/CODEOWNERS",
  "**/auth/**", "**/authn/**", "**/authz/**", "**/oauth/**", "**/iam/**", "**/rbac/**", "**/acl/**",
  "**/permissions/**", "**/security/**", "**/authentication/**", "**/authorization/**",
  "**/.env", "**/.env.*", "**/secrets/**", "**/*.pem", "**/*.key", "**/*.tfvars",
];
const MIGRATION_PATH = /(^|\/)(migrations|migrate|alembic|prisma)\/|(^|\/)(db|database)\/.+\.sql$/;
const FLAG_VALUE = /\b(true|false|on|off|0|1)\b/i;
const FLAG_NAME = /flag|enabled|feature/i;
const CHANGED_LINE = /^[+-]/;
const DIFF_HEADER = /^(\+\+\+|---)/;
const HIGH_SQL = [
  [/\bDROP\s+(TABLE|COLUMN|INDEX|VIEW|SCHEMA)\b/i, "drop"],
  [/\bRENAME\b/i, "rename"],
  [/\bSET\s+NOT\s+NULL\b/i, "NOT NULL"],
  [/\bADD\s+COLUMN\b[\s\S]*\bNOT\s+NULL\b/i, "NOT NULL"],
  [/\bADD\s+COLUMN\b[\s\S]*\bDEFAULT\b/i, "default backfill"],
  [/\b(UPDATE|DELETE\s+FROM)\b/i, "data rewrite"],
];

const entry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (entry) main(process.argv.slice(2));
