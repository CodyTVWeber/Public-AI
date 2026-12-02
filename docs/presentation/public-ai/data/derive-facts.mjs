#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Usage: derive-facts.mjs [--registry] [--root DIR]
Re-derives every number on the Public AI deck from the checkout and writes facts.json beside this script.
  --registry  also read the latest public-ai-sync version from registry.npmjs.org
  --root DIR  repo root (default: git toplevel of this script)`;

const RULE_SCRIPT_HOSTS = ["scripts", "skills/repo/setup-repo/assets/scripts", ".claude"];
const CLASSES = ["core", "support", "aliases", "design", "experimental", "other"];
const STATIONS = ["align", "write-plan", "implement", "review", "verify-change", "watch", "deploy", "monitor"];

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
const lines = text => text.split("\n").filter(Boolean);
const read = (root, path) => readFileSync(join(root, path), "utf8");
const tracked = (root, ...patterns) => lines(git(root, "ls-files", "--", ...patterns));
const directChildren = (root, dir, extension) => tracked(root, `${dir}/*${extension}`).filter(file => !file.slice(dir.length + 1).includes("/"));
const tally = items => items.reduce((acc, key) => ({ ...acc, [key]: (acc[key] || 0) + 1 }), {});
const sortKeys = object => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));

function catalogRows(root) {
  return lines(read(root, "skills/CATALOG.md"))
    .map(line => line.match(/^\| `([^`]+)` \| (\w+) \|/))
    .filter(Boolean)
    .map(([, skill, skillClass]) => ({ skill, skillClass }));
}

function skillFacts(root) {
  const files = tracked(root, "skills/**/SKILL.md");
  const rows = catalogRows(root);
  const manifest = JSON.parse(read(root, "skills/repo/setup-repo/assets/skills-manifest.json"));
  return {
    skillFiles: files.length,
    catalogRows: rows.length,
    byClass: Object.fromEntries(CLASSES.map(name => [name, tally(rows.map(row => row.skillClass))[name] || 0])),
    manifestClassSizes: Object.fromEntries(CLASSES.map(name => [name, manifest[name].length])),
    byDomain: sortKeys(tally(files.map(file => file.split("/")[1]))),
    reviewStages: files.filter(file => /^skills\/development\/review\/review-[^/]+\/SKILL\.md$/.test(file)).length,
    chainSkillDirs: files.filter(file => file.startsWith("skills/development/chains/")).length,
    stationSkillsPresent: STATIONS.filter(name => files.some(file => file.endsWith(`/${name}/SKILL.md`))),
    ticketOptional: files.some(file => file.endsWith("/ticket/SKILL.md")),
  };
}

function readmeRuleRows(root) {
  return lines(read(root, "rules/README.md"))
    .map(line => line.match(/^\| \[([^\]]+)\.md\]\([^)]*\) \| .*? \| (.*) \|$/))
    .filter(Boolean)
    .map(([, rule, enforcedBy]) => ({ rule, enforcedBy }));
}

function scriptsReferencing(root, rule) {
  const hits = tracked(root, ...RULE_SCRIPT_HOSTS.map(host => `${host}/**/*.sh`))
    .filter(file => !file.includes("/tests/") && read(root, file).includes(`rules/${rule}`));
  return hits;
}

function classifyRule(root, rule, readmeRows) {
  const row = readmeRows.find(candidate => candidate.rule === rule);
  const cell = row ? row.enforcedBy : "";
  const scripts = scriptsReferencing(root, rule);
  const named = cell.match(/[\w./-]+\.sh/g) || [];
  if (rule === "deterministic-checks") return { rule, kind: "meta", cell, scripts };
  const kind = scripts.length > 0 || named.length > 0 ? "script" : "judgment";
  return { rule, kind, cell, scripts, named };
}

function ruleFacts(root) {
  const names = directChildren(root, "rules", ".md").map(file => file.slice(6, -3)).filter(name => name !== "README");
  const readmeRows = readmeRuleRows(root);
  const classified = names.map(rule => classifyRule(root, rule, readmeRows));
  const byKind = kind => classified.filter(entry => entry.kind === kind).map(entry => entry.rule);
  return {
    topLevel: names.length,
    conversation: directChildren(root, "rules/conversation", ".md").length,
    scriptBacked: byKind("script"),
    judgmentOnly: byKind("judgment"),
    meta: byKind("meta"),
    scriptBackedDetail: classified.filter(entry => entry.kind === "script"),
  };
}

function toolingFacts(root) {
  const settings = JSON.parse(read(root, ".claude/settings.json"));
  const rules = JSON.parse(execFileSync("bash", [join(root, "skills/repo/setup-repo/assets/scripts/code-quality-check.sh"), "--list-rules"], { encoding: "utf8" }));
  return {
    lintScripts: directChildren(root, "scripts/lint", ".sh").length,
    guardScripts: directChildren(root, "scripts/guard", ".sh").length,
    privacyCheck: existsSync(join(root, "scripts/check-privacy.sh")),
    installHooks: existsSync(join(root, "scripts/install-hooks.sh")),
    claudeHookEvents: Object.keys(settings.hooks),
    codeQualityRules: rules.length,
    testFiles: tracked(root, "**/*.test.sh", "**/*.test.mjs", "**/*.test.js").length,
    license: lines(read(root, "LICENSE"))[0],
  };
}


async function registryVersion() {
  const response = await fetch("https://registry.npmjs.org/public-ai-sync/latest");
  const body = await response.json();
  return { version: body.version, license: body.license };
}

async function npmFacts(root, queryRegistry) {
  const local = JSON.parse(read(root, "packages/public-ai-sync/package.json"));
  if (!queryRegistry) return { registry: "not queried" };
  const remote = await registryVersion();
  return { registryMatchesLocal: remote.version === local.version, license: remote.license };
}

function parseArgs(argv) {
  const rootIndex = argv.indexOf("--root");
  const here = dirname(fileURLToPath(import.meta.url));
  const root = rootIndex >= 0 ? argv[rootIndex + 1] : git(here, "rev-parse", "--show-toplevel").trim();
  return { root, registry: argv.includes("--registry"), help: argv.includes("-h") || argv.includes("--help") };
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options.help) return console.log(USAGE);
  const { root } = options;
  const facts = {
    source: { commit: git(root, "rev-parse", "HEAD").trim() },
    skills: skillFacts(root),
    rules: ruleFacts(root),
    tooling: toolingFacts(root),
    npm: await npmFacts(root, options.registry),
  };
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), "facts.json"), `${JSON.stringify(facts, null, 2)}\n`);
  console.log(JSON.stringify(facts, null, 2));
}

main(process.argv.slice(2));
