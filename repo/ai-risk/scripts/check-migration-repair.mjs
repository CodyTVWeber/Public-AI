#!/usr/bin/env node
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { evaluateRepair } from "./ai-risk_repair-shape.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_STACK = {
  migrationDirs: ["db/migrations", "db/migrate", "prisma/migrations"],
  migrationHistoryTable: "schema_migrations",
};

async function main(argv) {
  const opts = parseArgs(argv);
  opts.stack = await loadStack(opts.root);
  const result = evaluateRepair(opts);
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exit(result.ok ? 0 : 1);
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

async function loadStack(root) {
  for (const file of [
    join(root, "shared/stack-paths.mjs"),
    join(HERE, "../../../shared/stack-paths.mjs"),
  ]) {
    if (!existsSync(file)) continue;
    const mod = await import(pathToFileURL(file).href);
    return mod.loadStackPaths(root);
  }
  return { ...DEFAULT_STACK };
}

const entry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (entry) main(process.argv.slice(2));
