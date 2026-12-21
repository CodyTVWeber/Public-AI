import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { runUser } from "../lib/user-home.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const COPIES = [
  "repo/install-self-skills.mjs",
  "repo/install-self-skills_plan.mjs",
  "repo/install-self-skills_names.mjs",
  "repo/install-self-skills_cover.mjs",
  "repo/install-self-skills_former.mjs",
  "repo/install-self-skills_products.mjs",
  "repo/install-self-skills_fs.mjs",
  "repo/install-self-skills_rules.mjs",
  "repo/setup-repo/scripts/lib/setuplib/skills_sets.mjs",
  "repo/setup-repo/scripts/lib/setuplib/util.mjs",
];

test("checkout links skills and rules into home", () => {
  const pack = fixturePack();
  const home = tempDir();
  const binDir = outsideBin();
  try {
    assert.equal(runUser(["--home", home], { env: envFor(pack), binDir }), 0);
    assert.equal(existsSync(join(home, ".agents/skills/demo/SKILL.md")), true);
    assert.equal(existsSync(join(home, ".claude/skills/demo")), true);
    assert.equal(existsSync(join(home, ".cursor/skills/demo")), true);
    assert.equal(existsSync(join(home, ".grok/skills/demo")), true);
    assert.equal(lstatSync(join(home, ".claude/rules/public-ai.md")).isFile(), true);
    assert.equal(readFileSync(join(home, ".claude/rules/public-ai.md"), "utf8").startsWith("<!-- public-ai:generated"), true);
    assert.equal(existsSync(join(home, ".claude/CLAUDE.md")), false);
    assert.equal(readlinkSync(join(home, ".gemini/GEMINI.md")).endsWith("repo/ai-setup/GEMINI.md"), true);
    assert.equal(runUser(["--check", "--home", home], { env: envFor(pack), binDir }), 0);
    assert.equal(runUser(["--nope"], { env: envFor(pack), binDir }), 2);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("user CLAUDE.md and skills coexist", () => {
  const pack = fixturePack();
  const home = tempDir();
  const binDir = outsideBin();
  mkdirSync(join(home, ".claude/skills/own"), { recursive: true });
  writeFileSync(join(home, ".claude/CLAUDE.md"), "user\n");
  try {
    assert.equal(runUser(["--home", home], { env: envFor(pack), binDir }), 0);
    assert.equal(readFileSync(join(home, ".claude/CLAUDE.md"), "utf8"), "user\n");
    assert.equal(existsSync(join(home, ".claude/skills/own")), true);
    assert.equal(runUser(["--check", "--home", home], { env: envFor(pack), binDir }), 0);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("check writes no home links", () => {
  const pack = fixturePack();
  const home = tempDir();
  try {
    assert.equal(runUser(["--check", "--home", home], { env: envFor(pack), binDir: outsideBin() }), 1);
    assert.equal(existsSync(join(home, ".claude")), false);
    assert.equal(existsSync(join(home, ".agents")), false);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("clone source links home", () => {
  const pack = fixturePack();
  const home = tempDir();
  commitPack(pack);
  const env = {
    ...process.env,
    PUBLIC_AI_DIR: "",
    PUBLIC_AI_SYNC_SOURCE: pathToFileURL(pack).href,
    PUBLIC_AI_SYNC_REF: "main",
  };
  try {
    assert.equal(runUser(["--home", home], { env, binDir: outsideBin() }), 0);
    assert.equal(existsSync(join(home, ".public-ai/src/repo/install-self-skills.mjs")), true);
    assert.equal(existsSync(join(home, ".agents/skills/demo/SKILL.md")), true);
    assert.equal(existsSync(join(home, ".gemini/AGENTS.md")), true);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("check plans against current main when the cache is stale", () => {
  const pack = fixturePack();
  const home = tempDir();
  commitPack(pack);
  const env = {
    ...process.env,
    PUBLIC_AI_DIR: "",
    PUBLIC_AI_SYNC_SOURCE: pathToFileURL(pack).href,
    PUBLIC_AI_SYNC_REF: "main",
  };
  try {
    assert.equal(runUser(["--home", home], { env, binDir: outsideBin() }), 0);
    assert.equal(runUser(["--check", "--home", home], { env, binDir: outsideBin() }), 0);
    writeSkill2(pack);
    git(pack, ["add", "."]);
    git(pack, ["commit", "-m", "more"]);
    assert.equal(runUser(["--check", "--home", home], { env, binDir: outsideBin() }), 1);
    assert.equal(existsSync(join(home, ".agents/skills/extra")), false);
    assert.equal(runUser(["--home", home], { env, binDir: outsideBin() }), 0);
    assert.equal(runUser(["--check", "--home", home], { env, binDir: outsideBin() }), 0);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("check with a stale cache and no new names stays clean", () => {
  const pack = fixturePack();
  const home = tempDir();
  commitPack(pack);
  const env = {
    ...process.env,
    PUBLIC_AI_DIR: "",
    PUBLIC_AI_SYNC_SOURCE: pathToFileURL(pack).href,
    PUBLIC_AI_SYNC_REF: "main",
  };
  try {
    assert.equal(runUser(["--home", home], { env, binDir: outsideBin() }), 0);
    writeFileSync(join(pack, "NOTES.md"), "notes\n");
    git(pack, ["add", "."]);
    git(pack, ["commit", "-m", "notes"]);
    assert.equal(runUser(["--check", "--home", home], { env, binDir: outsideBin() }), 0);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("check without cache leaves no temp clone", () => {
  const pack = fixturePack();
  const home = tempDir();
  commitPack(pack);
  const env = {
    ...process.env,
    PUBLIC_AI_DIR: "",
    PUBLIC_AI_SYNC_SOURCE: pathToFileURL(pack).href,
    PUBLIC_AI_SYNC_REF: "main",
  };
  const before = tempClones();
  try {
    runUser(["--check", "--home", home], { env, binDir: outsideBin() });
    assert.deepEqual(tempClones().filter((n) => !before.includes(n)), []);
    assert.equal(existsSync(join(home, ".public-ai")), false);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("check offline with a cache uses the cache", () => {
  const pack = fixturePack();
  const home = tempDir();
  commitPack(pack);
  const env = {
    ...process.env,
    PUBLIC_AI_DIR: "",
    PUBLIC_AI_SYNC_SOURCE: pathToFileURL(pack).href,
    PUBLIC_AI_SYNC_REF: "main",
  };
  try {
    assert.equal(runUser(["--home", home], { env, binDir: outsideBin() }), 0);
    const offline = { ...env, PUBLIC_AI_SYNC_SOURCE: pathToFileURL(join(pack, "gone")).href };
    assert.equal(runUser(["--check", "--home", home], { env: offline, binDir: outsideBin() }), 0);
  } finally {
    rmSync(pack, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

function tempClones() {
  return readdirSync(tmpdir()).filter((n) => n.startsWith("public-ai-user-"));
}

function writeSkill2(pack) {
  const dir = join(pack, "development", "extra");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), "---\nname: extra\n---\n# extra\n");
}

function envFor(pack) {
  return { ...process.env, PUBLIC_AI_DIR: pack, PUBLIC_AI_SYNC_SOURCE: "" };
}

function fixturePack() {
  const pack = tempDir();
  for (const rel of COPIES) copyRepo(pack, rel);
  writeSkill(pack);
  writeRules(pack);
  return pack;
}

function copyRepo(pack, rel) {
  const dest = join(pack, rel);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(ROOT, rel), dest);
}

function writeSkill(pack) {
  const dir = join(pack, "development", "demo");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), "---\nname: demo\n---\n# demo\n");
}

function writeRules(pack) {
  const dir = join(pack, "repo", "ai-setup");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "AGENTS.md"), "# rules\n");
  writeFileSync(join(dir, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(dir, "GEMINI.md"), "@AGENTS.md\n");
}

function commitPack(dir) {
  git(dir, ["init", "-b", "main"]);
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "init"]);
}

function git(dir, args) {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
}

function outsideBin() {
  return join(tempDir(), "bin");
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), "pai-user-"));
}
