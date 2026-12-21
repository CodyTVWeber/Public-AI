#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { classOf, duplicateMessages, manifestPairs, minTiersOf, onlyMessages, skillNames } from "./check-skill-catalog_skills.mjs";
import { bundleMessages, catalogMessages, tierMessages } from "./check-skill-catalog_rows.mjs";

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) showUsage();
  if (args.error) failUsage();
  const root = args.root || gitRoot();
  if (!root) failUsage();
  run(root);
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function parseArgs(argv) {
  let root = "";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg !== "--root") return { error: true };
    const value = argv[index + 1];
    if (!value) return { error: true };
    root = value;
    index += 1;
  }
  return { root };
}

function gitRoot() {
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (result.status !== 0) return "";
  return result.stdout.trim();
}

function run(root) {
  const place = located(root);
  if (!place) process.exit(EXIT_MISMATCH);
  const messages = collect(root, place);
  for (const message of messages) process.stderr.write(`check-skill-catalog: ${message}\n`);
  process.exit(messages.length ? EXIT_MISMATCH : EXIT_OK);
}

function located(root) {
  const manifest = regularFile(join(root, "repo/setup-repo/assets/skills-manifest.json"));
  const catalog = regularFile(join(root, "skills/CATALOG.md")) || regularFile(join(root, "CATALOG.md"));
  const missing = [];
  if (!manifest) missing.push("missing skills manifest");
  if (!catalog) missing.push("missing catalog");
  for (const message of missing) process.stderr.write(`check-skill-catalog: ${message}\n`);
  if (missing.length) return null;
  return { manifest, catalog };
}

function regularFile(file) {
  return existsSync(file) && statSync(file).isFile() ? file : "";
}

function collect(root, place) {
  const manifest = JSON.parse(readFileSync(place.manifest, "utf8"));
  const names = skillNames(root);
  const pairs = manifestPairs(manifest);
  const manifestNames = pairs.map((pair) => pair.name);
  return [
    ...duplicateMessages("skill", names),
    ...duplicateMessages("manifest", manifestNames),
    ...onlyMessages({ label: "skill missing from manifest", left: names, right: manifestNames }),
    ...onlyMessages({ label: "manifest name has no SKILL.md", left: manifestNames, right: names }),
    ...catalogMessages({ catalog: place.catalog, names, classes: classOf(pairs) }),
    ...tierMessages({ catalog: place.catalog, tiers: minTiersOf(root) }),
    ...bundleMessages({ root, manifest, skills: new Set(names) }),
  ];
}

const EXIT_OK = 0;
const EXIT_MISMATCH = 1;
const EXIT_USAGE = 2;
const USAGE = `Usage: check-skill-catalog.sh [--root DIR]
Fails unless the manifest classes core, support, aliases, design, experimental,
and other partition every SKILL.md name, and skills/CATALOG.md has one row
"| name | class |" for that name. Its Min tier cell equals the SKILL.md min-tier
(`-` when absent). The column is advisory: nothing filters on it. Each manifest bundle must name existing skills
and rules/ files, and no bundle may share a skill's name.
Name: frontmatter name, else the skill directory basename.
Exit: 0 ok, 1 mismatch, 2 usage`;

main();
