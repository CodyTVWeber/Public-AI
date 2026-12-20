import { mkdirSync, writeFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

export function writePack(root) {
  mkdirSync(join(root, "repo", "setup-repo", "assets"), { recursive: true });
  mkdirSync(join(root, "start-here"), { recursive: true });
  mkdirSync(join(root, "demo"), { recursive: true });
  mkdirSync(join(root, ".agents", "skills"), { recursive: true });
  mkdirSync(join(root, "shared"), { recursive: true });
  writeFileSync(join(root, "AGENTS.md"), "Read [catalog](CATALOG.md) and [start](start-here/SKILL.md).\n");
  writeFileSync(join(root, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(root, "GEMINI.md"), "@AGENTS.md\n");
  writeFileSync(join(root, "CATALOG.md"), "Skill `demo` and `start-here`.\n");
  writeFileSync(join(root, "start-here", "SKILL.md"), skill("start-here", "Route a task. See [demo](../demo/SKILL.md)."));
  writeFileSync(join(root, "demo", "SKILL.md"), skill("demo", "Fixture skill for wiring."));
  writeFileSync(join(root, "demo", "demo_body.md"), "Sibling body reached through SKILL.md.\n");
  writeFileSync(join(root, "repo", "setup-repo", "assets", "skills-manifest.json"), manifest());
  symlinkSync("../../demo", join(root, ".agents", "skills", "demo"));
  gitInit(root);
}

export function skill(name, description) {
  return `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n\nRun the fixture.\n`;
}

export function gitAdd(root) {
  spawnSync("git", ["add", "."], { cwd: root });
}

function manifest() {
  return `${JSON.stringify({ core: ["start-here"], other: ["demo"], aliases: [], slashOnly: [], all: "*" }, null, 2)}\n`;
}

function gitInit(root) {
  spawnSync("git", ["init"], { cwd: root });
  gitAdd(root);
}
