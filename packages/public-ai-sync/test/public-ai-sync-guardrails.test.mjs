import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../lib/config.mjs";
import { sync } from "../lib/run.mjs";
import { PRODUCT_ROOTS } from "../lib/skill-products.mjs";
import { PRODUCT_ROOTS as INSTALLER_ROOTS } from "../../../repo/install-self-skills_products.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const GUARDRAILS = readFileSync(
  join(ROOT, "repo", "setup-repo", "assets", "AGENTS.guardrails-sync.md"),
  "utf8",
);
const VENDOR_SKILLS = [".agents/skills", ".claude/skills", ".cursor/skills"];
const NAMED = ["align", "align-to-monitor"];

test("default sync wires vendor skill links with real SKILL.md", () => {
  const root = seedPack();
  try {
    assert.equal(sync(cfgOf(root)), 0);
    for (const name of NAMED) assertSkillLinked(root, name);
    assert.equal(existsSync(join(root, ".claude", "skills", "broken")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("explicit rules skills AI-setup paths still receive core files and vendor skill links", () => {
  const root = seedPack();
  try {
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_PATHS: "rules,skills,AI-setup" });
    for (const rel of ["AGENTS.md", "CLAUDE.md", "GEMINI.md", "shared", "repo", "understand", ".claude"]) {
      assert.ok(cfg.paths.includes(rel), rel);
    }
    assert.equal(sync(cfg), 0);
    assert.equal(lstatSync(join(root, "AGENTS.md")).isSymbolicLink(), true);
    assert.equal(lstatSync(join(root, "CLAUDE.md")).isSymbolicLink(), true);
    assert.equal(lstatSync(join(root, "GEMINI.md")).isSymbolicLink(), true);
    assert.equal(lstatSync(join(root, "shared")).isSymbolicLink(), true);
    assert.equal(lstatSync(join(root, "repo")).isSymbolicLink(), true);
    assert.equal(lstatSync(join(root, ".claude", "settings.json")).isSymbolicLink(), true);
    for (const name of NAMED) assertSkillLinked(root, name);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("existing AGENTS.md gets the marked guardrails section without losing content", () => {
  const root = seedPack();
  try {
    writeFileSync(join(root, "AGENTS.md"), "# Mine\n\nKeep this.\n");
    assert.equal(sync(cfgOf(root)), 0);
    const once = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.match(once, /^# Mine\n/);
    assert.match(once, /Keep this/);
    assert.match(once, /ai-guardrails:begin/);
    assert.match(once, /apirvwdm/);
    assert.match(once, /align, plan, implement, review, verify, watch, deploy, monitor/);
    assert.equal(sync(cfgOf(root)), 0);
    const twice = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.equal(twice, once);
    assert.equal(twice.split("ai-guardrails:begin").length - 1, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("consumer husky hooks get a marked Public-AI block", () => {
  const root = seedPack();
  try {
    mkdirSync(join(root, ".husky"));
    writeFileSync(join(root, ".husky", "pre-commit"), "#!/usr/bin/env sh\necho keep\n");
    assert.equal(sync(cfgOf(root)), 0);
    const once = readFileSync(join(root, ".husky", "pre-commit"), "utf8");
    assert.match(once, /echo keep/);
    assert.match(once, /public-ai-sync:begin/);
    assert.match(once, /check-clean-code\.sh/);
    const push = readFileSync(join(root, ".husky", "pre-push"), "utf8");
    assert.match(push, /public-ai-sync:begin/);
    assert.match(push, /pre-push-gate\.sh/);
    assert.equal(sync(cfgOf(root)), 0);
    assert.equal(readFileSync(join(root, ".husky", "pre-commit"), "utf8"), once);
    assert.equal(existsSync(join(root, "hooked")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("skip-hooks env leaves husky files unchanged", () => {
  const root = seedPack();
  try {
    mkdirSync(join(root, ".husky"));
    writeFileSync(join(root, ".husky", "pre-commit"), "keep\n");
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_SKIP_HOOKS: "1" });
    assert.equal(sync(cfg), 0);
    assert.equal(readFileSync(join(root, ".husky", "pre-commit"), "utf8"), "keep\n");
    assert.equal(existsSync(join(root, ".husky", "pre-push")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("consumer owned skill folder is left in place", () => {
  const root = seedPack();
  try {
    mkdirSync(join(root, ".claude", "skills", "team"), { recursive: true });
    writeFileSync(join(root, ".claude", "skills", "team", "SKILL.md"), "mine\n");
    assert.equal(sync(cfgOf(root)), 0);
    assert.equal(readFileSync(join(root, ".claude", "skills", "team", "SKILL.md"), "utf8"), "mine\n");
    assert.equal(lstatSync(join(root, ".claude", "skills", "team")).isSymbolicLink(), false);
    assertSkillLinked(root, "align");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("products frontmatter limits the vendor skill roots", () => {
  const root = seedPack();
  try {
    writeTree(join(root, "ai-source", "skills"), {
      "cursor-only/SKILL.md": "---\nname: cursor-only\nproducts: [cursor]\n---\nx\n",
    });
    assert.equal(sync(cfgOf(root)), 0);
    assert.equal(lstatSync(join(root, ".cursor/skills/cursor-only")).isSymbolicLink(), true);
    assert.equal(existsSync(join(root, ".claude/skills/cursor-only")), false);
    assert.equal(existsSync(join(root, ".agents/skills/cursor-only")), false);
    assertSkillLinked(root, "align");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("unknown product fails the sync", () => {
  const root = seedPack();
  try {
    writeTree(join(root, "ai-source", "skills"), {
      "bad/SKILL.md": "---\nname: bad\nproducts: [vim]\n---\nx\n",
    });
    assert.throws(() => sync(cfgOf(root)), /unknown product "vim"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("installer and package share one product map", () => {
  assert.deepEqual(PRODUCT_ROOTS, INSTALLER_ROOTS);
});

function assertSkillLinked(root, name) {
  const src = realpathSync(join(root, ".public-ai", "skills", name));
  assert.equal(readFileSync(join(src, "SKILL.md"), "utf8").includes(name), true);
  for (const dir of VENDOR_SKILLS) {
    const dest = join(root, dir, name);
    assert.equal(lstatSync(dest).isSymbolicLink(), true, dest);
    assert.equal(existsSync(join(dest, "SKILL.md")), true, dest);
    assert.equal(realpathSync(dest), src, dest);
    assert.equal(readlinkSync(dest).startsWith("/"), false, dest);
  }
}

function seedPack() {
  const root = tempDir();
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "demo-app" }));
  writeTree(join(root, "ai-source"), {
    "AGENTS.md": "agents-v1\n",
    "CLAUDE.md": "@AGENTS.md\n",
    "GEMINI.md": "@AGENTS.md\n",
    "rules/sample.md": "rule-v1\n",
    "shared/sample.md": "shared-v1\n",
    "understand/keep.md": "u\n",
    "repo/install-hooks.sh": "#!/usr/bin/env bash\nprintf 'yes\\n' > hooked\n",
    "repo/setup-repo/assets/AGENTS.guardrails-sync.md": GUARDRAILS,
    ".claude/settings.json": "{}\n",
    "skills/align/SKILL.md": "---\nname: align\n---\nalign\n",
    "skills/align-to-monitor/SKILL.md": "---\nname: align-to-monitor\n---\nalign-to-monitor\n",
  });
  mkdirSync(join(root, "ai-source", ".claude", "skills"), { recursive: true });
  symlinkSync("../../development/missing", join(root, "ai-source", ".claude", "skills", "broken"));
  return root;
}

function cfgOf(root, extra = {}) {
  return loadConfig({
    ...process.env,
    PUBLIC_AI_SYNC_SKIP: "",
    PUBLIC_AI_SYNC_SKIP_HOOKS: "",
    PUBLIC_AI_SYNC_ROOT: root,
    PUBLIC_AI_SYNC_SOURCE: join(root, "ai-source"),
    PUBLIC_AI_SYNC_TARGET: ".public-ai",
    PUBLIC_AI_SYNC_PATHS: "",
    PUBLIC_AI_SYNC_REF: "main",
    ...extra,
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
  return mkdtempSync(join(tmpdir(), "pai-guard-"));
}
