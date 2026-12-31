#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lastReleaseTag } from "./pack-paths.mjs";
import { parseReleaseVersion } from "../../release-version.mjs";

const PREFIXES = ["feat", "fix", "refactor", "docs", "chore"];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PRINT = "--print";
const SUBJECTS = "--subjects";
const OUT = "--out";

export function pullsFromSubjects(subjects) {
  const seen = new Set();
  const pulls = [];
  for (const subject of subjects) addPull(pulls, seen, subject);
  return pulls;
}

export function groupPulls(pulls) {
  const grouped = emptyGroups();
  for (const pull of pulls) grouped[prefixOf(pull.title)].push(pull);
  return grouped;
}

export function formatReleaseNotes({ version, grouped }) {
  const lines = [`Release ${version}`, ""];
  for (const prefix of PREFIXES) appendGroup(lines, prefix, grouped[prefix] || []);
  appendRegistries(lines);
  return `${lines.join("\n")}\n`;
}

function main(argv) {
  const version = parseReleaseVersion(process.env.RELEASE_VERSION || "");
  const notes = formatReleaseNotes({
    version,
    grouped: groupPulls(pullsFromSubjects(loadSubjects(argv))),
  });
  const dest = flagValue(argv, OUT);
  if (dest) writeFileSync(dest, notes);
  if (argv.includes(PRINT)) {
    process.stdout.write(notes);
    return;
  }
  createRelease(version, notes);
}

function loadSubjects(argv) {
  const file = flagValue(argv, SUBJECTS);
  if (file) return readLines(file);
  return gitSubjects(releaseRoot());
}

function gitSubjects(root) {
  const tag = `v${parseReleaseVersion(process.env.RELEASE_VERSION || "")}`;
  const prev = previousTag(root, tag);
  const range = prev ? `${prev}..${tag}` : tag;
  const text = git(root, ["log", "--pretty=%s", range]);
  return text ? text.split("\n") : [];
}

function previousTag(root, tag) {
  const last = lastReleaseTag(root);
  if (last && last !== tag) return last;
  const tags = git(root, ["tag", "--list", "v*", "--sort=-v:refname"]).split("\n").filter(Boolean);
  return tags.find((name) => name !== tag) || "";
}

function createRelease(version, notes) {
  const tag = `v${version}`;
  if (releaseExists(tag)) {
    process.stdout.write(`release-notes: ${tag} already exists\n`);
    return;
  }
  const dest = join(releaseRoot(), ".git", "release-notes.md");
  writeFileSync(dest, notes);
  gh(["release", "create", tag, "--title", tag, "--notes-file", dest, "--verify-tag"]);
  process.stdout.write(`release-notes: created ${tag}\n`);
}

function releaseExists(tag) {
  const result = spawnSync("gh", ["release", "view", tag], { encoding: "utf8" });
  return result.status === 0;
}

function addPull(pulls, seen, subject) {
  const pull = pullFromSubject(subject);
  if (!pull || seen.has(pull.number)) return;
  seen.add(pull.number);
  pulls.push(pull);
}

function pullFromSubject(subject) {
  const squash = String(subject).match(/^(.*) \(#(\d+)\)$/);
  if (squash) return { number: Number(squash[2]), title: squash[1] };
  const merge = String(subject).match(/^Merge pull request #(\d+) /);
  if (merge) return { number: Number(merge[1]), title: subject };
  return null;
}

function prefixOf(title) {
  const match = String(title).match(/^(feat|fix|refactor|docs|chore)(\([^)]+\))?:/);
  return match ? match[1] : "chore";
}

function emptyGroups() {
  return { feat: [], fix: [], refactor: [], docs: [], chore: [] };
}

function appendGroup(lines, prefix, rows) {
  if (rows.length === 0) return;
  lines.push(`## ${prefix}`);
  for (const row of rows) lines.push(`- #${row.number} ${displayTitle(row.title)}`);
  lines.push("");
}

function displayTitle(title) {
  return String(title).replace(/^(feat|fix|refactor|docs|chore)(\([^)]+\))?:\s*/, "");
}

function appendRegistries(lines) {
  lines.push("## Registries");
  for (const row of REGISTRY_LINKS) lines.push(`- ${row}`);
}

function flagValue(argv, flag) {
  const index = argv.indexOf(flag);
  if (index < 0) return "";
  return argv[index + 1] || "";
}

function readLines(path) {
  return readFileSync(path, "utf8").split("\n").filter(Boolean);
}

function releaseRoot() {
  return process.env.RELEASE_ROOT || ROOT;
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "git failed").trim());
  return result.stdout.trim();
}

function gh(args) {
  const result = spawnSync("gh", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "gh failed").trim());
}

const REGISTRY_LINKS = [
  "npm: https://www.npmjs.com/package/public-ai-sync",
  "PyPI: https://pypi.org/project/public-ai-python/",
  "crates.io: https://crates.io/crates/public-ai-install",
  "RubyGems: https://rubygems.org/gems/public-ai-install",
  "NuGet: https://www.nuget.org/packages/PublicAiInstall",
  "Maven Central: https://central.sonatype.com/artifact/io.github.codytvweber/public-ai-maven",
  "Packagist: https://packagist.org/packages/public-ai/installer",
  "Go: https://pkg.go.dev/github.com/CodyTVWeber/Public-AI/packages/public-ai-go",
];

const invoked = process.argv[1];
if (invoked && import.meta.url === pathToFileURL(invoked).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`release-notes: ${err.message}\n`);
    process.exit(1);
  }
}
