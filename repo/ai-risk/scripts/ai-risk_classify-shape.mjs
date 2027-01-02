#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globMatch, hasImporters, isAddedSource, readDiff } from "./ai-risk_shape-diff.mjs";
import { additiveChangeState, additiveSqlShape, sqlFromDiff } from "./ai-risk_additive-sql.mjs";
import {
  changeIsDeletionOnly,
  contractShape,
  hasContractDeclare,
  remainingRefs,
} from "./ai-risk_contract-shape.mjs";
import { repairShape } from "./ai-risk_repair-shape.mjs";

export async function classifyFiles(opts) {
  const stack = await loadStack(opts.root);
  const files = opts.files;
  const snaps = files.map((path) => ({ path, diff: readDiff({ ...opts, path }) }));
  const state = additiveChangeState(sqlTexts(snaps, stack));
  const contractOk = hasContractDeclare(opts.declare) && changeIsDeletionOnly(snaps);
  return snaps.map((row) => classifyOne({
    ...opts,
    path: row.path,
    stack,
    files,
    state,
    diff: row.diff,
    contractOk,
  }));
}

async function main(argv) {
  const opts = parseArgs(argv);
  const rows = (await classifyFiles(opts)).filter(Boolean);
  process.stdout.write(`${JSON.stringify(rows)}\n`);
}

function parseArgs(argv) {
  const opts = { root: process.cwd(), base: "", declare: "", files: [] };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") opts.root = argv[++i];
    else if (argv[i] === "--base") opts.base = argv[++i];
    else if (argv[i] === "--declare") opts.declare = argv[++i];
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
  if (!ctx.diff.text.trim()) return null;
  const shape = shapeOf({ ...ctx, ...ctx.diff });
  if (!shape) return null;
  return { path: ctx.path, tier: shape.tier, why: shape.why };
}

function shapeOf(ctx) {
  const repair = repairShape(ctx);
  if (repair) return repair;
  if (isMigration(ctx.path, ctx.stack.migrationDirs) || isSql(ctx.path)) {
    return migrationShape(ctx);
  }
  return nonSqlShape(ctx);
}

function nonSqlShape(ctx) {
  if (isAddedSource(ctx) && !hasImporters(ctx)) {
    return { tier: "low", why: "new file with no callers" };
  }
  const contract = contractShape({
    ...ctx,
    text: ctx.text,
    deleted: ctx.deleted,
    hasRemainingRefs: remainingRefs(ctx),
  });
  if (contract) return contract;
  if (isFlagFlip(ctx.text)) {
    return { tier: "low", why: "flag flip with instant revert" };
  }
  return null;
}

function migrationShape(ctx) {
  return additiveSqlShape(ctx.text, ctx.state);
}

function sqlTexts(snaps, stack) {
  return snaps
    .filter((row) => isSqlPath(row.path, stack) && row.diff.text.trim())
    .map((row) => sqlFromDiff(row.diff.text));
}

function isSqlPath(path, stack) {
  return isMigration(path, stack.migrationDirs) || isSql(path);
}

function isProtected(path, globs) {
  if (EXAMPLE_ENV.has(basename(path))) return false;
  const norm = path.replaceAll("\\", "/");
  return globs.some((glob) => globMatch(glob, norm));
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

const entry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (entry) main(process.argv.slice(2));
