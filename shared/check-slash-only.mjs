#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const KEY = /^disable-model-invocation:\s*true\s*$/m;
const NAME = /^name:\s*(.+?)\s*$/m;
const LINK = /\]\(([^)#\s]+)/g;

function main() {
  const root = rootFrom(process.argv.slice(2));
  const manifest = JSON.parse(readFileSync(join(root, "repo/setup-repo/assets/skills-manifest.json"), "utf8"));
  const skills = loadSkills(root);
  const errors = problems(manifest.slashOnly || [], skills);
  for (const line of errors) process.stderr.write(`${line}\n`);
  process.stdout.write(`${JSON.stringify({ ok: errors.length === 0, errors })}\n`);
  process.exit(errors.length ? 1 : 0);
}

function rootFrom(argv) {
  const at = argv.indexOf("--root");
  if (at >= 0 && argv[at + 1]) return resolve(argv[at + 1]);
  return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
}

function loadSkills(root) {
  return skillFiles(root, root).map((file) => skillOf(file));
}

function skillFiles(dir, root) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...skillFiles(full, root));
    else if (entry.name === "SKILL.md") found.push(full);
  }
  return found;
}

function skillOf(file) {
  const real = realpathSync(file);
  const text = readFileSync(real, "utf8");
  const front = text.split("---")[1] || "";
  const name = (front.match(NAME) || [])[1] || "";
  return { name, real, dir: dirname(real), slash: KEY.test(front), text };
}

function problems(list, skills) {
  const names = new Set(skills.map((skill) => skill.name));
  const listed = new Set(list);
  const out = [];
  for (const name of list) if (!names.has(name)) out.push(`not a skill: ${name}`);
  for (const skill of skills) out.push(...skillProblems(skill, listed, skills));
  return out;
}

function skillProblems(skill, listed, skills) {
  const out = [];
  if (listed.has(skill.name) && !skill.slash) out.push(`missing key: ${skill.name}`);
  if (!listed.has(skill.name) && skill.slash) out.push(`unlisted key: ${skill.name}`);
  if (skill.slash) return out;
  return out.concat(linkProblems(skill, skills.filter((other) => listed.has(other.name))));
}

function linkProblems(skill, slashSkills) {
  const targets = linkTargets(skill);
  return slashSkills
    .filter((other) => other.name !== skill.name && targets.some((target) => inside(target, other.dir)))
    .map((other) => `linked from ${skill.name}: ${other.name}`);
}

function linkTargets(skill) {
  const found = [];
  for (const match of skill.text.matchAll(LINK)) {
    const path = resolve(skill.dir, match[1]);
    if (existsSync(path)) found.push(realpathSync(path));
  }
  return found;
}

function inside(target, dir) {
  return target === dir || target.startsWith(`${dir}/`);
}

main();
