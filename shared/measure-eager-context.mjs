#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { entryBytes, rulesBytes, sizeOrNull, skillRootBytes, tokensOf } from "./measure-eager-context_roots.mjs";

const USAGE = "Usage: measure-eager-context.sh --home DIR --scenario outside|checkout [--root DIR] [--budget FILE]";
const EXIT_OVER = 1;
const EXIT_USAGE = 2;
const SCENARIOS = ["outside", "checkout"];

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index].replace(/^--/, "");
    if (!["home", "root", "scenario", "budget"].includes(key) || argv[index + 1] === undefined) return null;
    args[key] = argv[index + 1];
  }
  return args;
}

function fail() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function sized(name, bytes) {
  return { name, bytes, tokens: tokensOf(bytes) };
}

function measure(args) {
  const roots = [sized("home-skills", skillRootBytes(join(args.home, ".claude", "skills")))];
  const checkout = args.scenario === "checkout";
  if (checkout) roots.push(sized("repo-skills", skillRootBytes(join(args.root, ".claude", "skills"))));
  const rules = sized("rules", rulesBytes(join(args.home, ".claude", "rules")));
  const entry = sized("entry", checkout ? entryBytes(args.root) : 0);
  const bytes = [...roots, rules, entry].reduce((sum, part) => sum + part.bytes, 0);
  return { roots, rules, entry, total: sized("total", bytes) };
}

function limits(report, args) {
  const checks = [];
  const totalKey = args.scenario === "checkout" ? "checkoutClaudeTokens" : "outsideTokens";
  checks.push([totalKey, report.total.tokens]);
  if (args.scenario === "checkout") {
    checks.push(["agentsMd", sizeOrNull(join(args.root, "AGENTS.md"))]);
    checks.push(["userRulesFile", sizeOrNull(join(args.root, "repo", "ai-setup", "AGENTS.md"))]);
  }
  return checks;
}

function overBudget(report, args) {
  if (!args.budget || !existsSync(args.budget)) return [];
  const budget = JSON.parse(readFileSync(args.budget, "utf8"));
  return limits(report, args)
    .filter(([key, value]) => value !== null && key in budget && value > budget[key])
    .map(([key, value]) => `over budget: ${key} ${value} > ${budget[key]}`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args || !args.home || !SCENARIOS.includes(args.scenario)) fail();
  if (args.scenario === "checkout" && !args.root) fail();
  const report = measure(args);
  process.stdout.write(`${JSON.stringify(report)}\n`);
  const over = overBudget(report, args);
  for (const line of over) process.stderr.write(`${line}\n`);
  if (over.length) process.exit(EXIT_OVER);
}

main();
