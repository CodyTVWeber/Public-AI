import { test } from "node:test";
import assert from "node:assert/strict";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { installCommand } from "../assets/public-ai-gate.mjs";
import { loadConfig } from "../lib/config.mjs";
import { sync } from "../lib/run.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const ASSET_DIR = join(ROOT, "packages", "public-ai-sync", "assets");
const COMMAND = "node .cursor/hooks/public-ai-gate.mjs";
const CLOSED_TIMEOUT = 300;
const OPEN_TIMEOUT = 30;

test("AC-5 sync writes the hook pair outside the managed gitignore", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root)), 0);
    assertHookPair(root);
    assertGitignoreOmitsHooks(root);
    assertClosedHooks(readHooks(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-4 preToolUse and beforeShellExecution set failClosed and timeout 300", () => {
  const root = seedConsumer();
  try {
    const dest = join(root, ".cursor/hooks.json");
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, otherHooks());
    assert.equal(sync(cfgFor(root)), 0);
    const body = readHooks(root);
    assertClosed(body.hooks.preToolUse);
    assertClosed(body.hooks.beforeShellExecution);
    assertOpen(body.hooks.beforeReadFile);
    assertOpen(body.hooks.postToolUse);
    assert.equal(body.hooks.preToolUse.some((row) => row.command === "echo other"), true);
    assert.equal(body.version, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("second sync keeps a foreign gate script", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root)), 0);
    const script = join(root, ".cursor/hooks/public-ai-gate.mjs");
    writeFileSync(script, "foreign-hook\n");
    rmSync(join(root, ".cursor/hooks/public-ai-gate-install.mjs"));
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(script, "utf8"), "foreign-hook\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("second sync writes an asset byte back onto our gate file", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root)), 0);
    const name = "public-ai-gate-shell.mjs";
    const dest = join(root, ".cursor/hooks", name);
    writeFileSync(dest, readFileSync(dest, "utf8") + " ");
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(dest, "utf8"), readFileSync(join(ASSET_DIR, name), "utf8"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("sync refreshes a gate script that still names the install override", () => {
  const root = seedConsumer();
  try {
    mkdirSync(join(root, ".cursor/hooks"), { recursive: true });
    writeFileSync(join(root, ".cursor/hooks/public-ai-gate.mjs"), "echo PUBLIC_AI_GATE_INSTALL\n");
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(join(root, ".cursor/hooks/public-ai-gate.mjs"), "utf8").includes("PUBLIC_AI_GATE_INSTALL"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("broken hooks file is left unchanged", () => {
  const root = seedConsumer();
  try {
    const dest = join(root, ".cursor/hooks.json");
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, "{");
    assert.notEqual(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(dest, "utf8"), "{");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("AC-7 default install command follows the consumer and the pack checkout", () => {
  const plain = tempDir();
  const pack = tempDir();
  try {
    assert.equal(installCommand(plain, {}), "npm install && npx public-ai-sync");
    mkdirSync(join(pack, "packages/public-ai-sync/bin"), { recursive: true });
    writeFileSync(join(pack, "packages/public-ai-sync/bin/sync.mjs"), "");
    assert.equal(installCommand(pack, {}), "node repo/install-self-skills.mjs");
    assert.equal(installCommand(plain, { PUBLIC_AI_GATE_INSTALL: "echo custom" }), "echo custom");
  } finally {
    rmSync(plain, { recursive: true, force: true });
    rmSync(pack, { recursive: true, force: true });
  }
});

test("AC-6 rule text says install then read both marker files before editing", () => {
  assertRulePointer("AGENTS.md");
  assertRule(GUARDRAILS);
});

test("AC-8 open bypasses are written in the rule text and left unfixed", () => {
  assertBypassPointer("AGENTS.md");
  assertBypass(GUARDRAILS);
  const gate = readFileSync(join(ASSET_DIR, "public-ai-gate.mjs"), "utf8");
  assert.match(gate, /postToolUse shell/);
});

function assertRulePointer(rel) {
  const text = readFileSync(join(ROOT, rel), "utf8");
  assert.match(text, /Install then read/);
  assert.match(text, /AGENTS\.guardrails-sync\.md/);
}

function assertBypassPointer(rel) {
  const text = readFileSync(join(ROOT, rel), "utf8");
  assert.match(text, /Bypass risks|bypass risks/);
  assert.match(text, /AGENTS\.guardrails-sync\.md/);
}

function assertRule(rel) {
  const text = readFileSync(join(ROOT, rel), "utf8");
  assert.match(text, /Install then read/);
  assert.match(text, /npm install && npx public-ai-sync/);
  assert.match(text, /node repo\/install-self-skills\.mjs/);
  assert.match(text, /\.cursor\/skills\/align-to-monitor\/SKILL\.md/);
  assert.match(text, /The edit stays denied/);
}

function assertBypass(rel) {
  const text = readFileSync(join(ROOT, rel), "utf8");
  assert.match(text, /Bypass risks, left open/);
  assert.match(text, /Unusual forms such as `ed`, `awk >`/);
  assert.match(text, /ls AGENTS\.md/);
  assert.match(text, /Grok Build CLI/);
}

const GUARDRAILS = "repo/setup-repo/assets/AGENTS.guardrails-sync.md";

function assertHookPair(root) {
  const dir = join(root, ".cursor/hooks");
  for (const name of readdirSync(ASSET_DIR).filter(gateAsset)) {
    const dest = join(dir, name);
    assert.equal(lstatSync(dest).isFile(), true, name);
    assert.equal(lstatSync(dest).isSymbolicLink(), false, name);
    assert.equal(readFileSync(dest, "utf8"), readFileSync(join(ASSET_DIR, name), "utf8"));
  }
}

function assertGitignoreOmitsHooks(root) {
  const text = readFileSync(join(root, ".gitignore"), "utf8");
  const managed = text.split("# end public-ai-sync")[0];
  assert.equal(managed.includes("public-ai-gate.mjs"), false);
  assert.equal(managed.includes("hooks.json"), false);
}

function assertClosedHooks(body) {
  assert.equal(body.version, 1);
  assertClosed(body.hooks.preToolUse);
  assertClosed(body.hooks.beforeShellExecution);
}

function assertClosed(list) {
  const row = list.find((item) => item.command === COMMAND);
  assert.equal(row.timeout, CLOSED_TIMEOUT);
  assert.equal(row.failClosed, true);
}

function assertOpen(list) {
  const row = list.find((item) => item.command === COMMAND);
  assert.equal(row.timeout, OPEN_TIMEOUT);
  assert.equal(Object.hasOwn(row, "failClosed"), false);
}

function readHooks(root) {
  return JSON.parse(readFileSync(join(root, ".cursor/hooks.json"), "utf8"));
}

function otherHooks() {
  return JSON.stringify({ hooks: { preToolUse: [{ command: "echo other" }] } });
}

function gateAsset(name) {
  return name.startsWith("public-ai-gate") && name.endsWith(".mjs");
}

function seedConsumer() {
  const root = tempDir();
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "demo-app" }));
  writeTree(join(root, "ai-source"), {
    "AGENTS.md": "agents-v1\n",
    "rules/sample.md": "rule-v1\n",
    "skills/demo/SKILL.md": "skill-v1\n",
  });
  return root;
}

function cfgFor(root) {
  return loadConfig({
    ...process.env,
    PUBLIC_AI_SYNC_SKIP: "",
    npm_config_global: "",
    PUBLIC_AI_SYNC_ROOT: root,
    PUBLIC_AI_SYNC_SOURCE: join(root, "ai-source"),
    PUBLIC_AI_SYNC_TARGET: ".public-ai",
    PUBLIC_AI_SYNC_PATHS: "rules,skills,AGENTS.md",
    PUBLIC_AI_SYNC_REF: "main",
  });
}

function writeTree(dir, files) {
  for (const [rel, body] of Object.entries(files)) {
    const path = join(dir, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), "pai-hook-"));
}
