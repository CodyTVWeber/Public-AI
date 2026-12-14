import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { loadConfig } from "../lib/config.mjs";
import { sync } from "../lib/run.mjs";
import { nextSharedVersion } from "../../release-version.mjs";
import { listFiles } from "../lib/fs-util.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BIN = join(ROOT, "packages", "public-ai-sync", "bin", "sync.mjs");
const BUMP = join(ROOT, "packages", "public-ai-sync", "scripts", "bump.mjs");

test("domain layout projects consumer rules and skills", () => {
  const root = seedDomainConsumer();
  try {
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "utf8"), "skill-v1\n");
    assert.equal(readFileSync(join(root, ".public-ai", "rules", "sample.md"), "utf8"), "rule-v1\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("skill md is readable after tmp cleanup when source SKILL.md links a sibling", () => {
  const root = seedLinkedSkill("demo.md", "skill-body\n");
  try {
    assert.equal(sync(cfgFor(root)), 0);
    assertReadableSkill(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "skill-body\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("skill md keeps tmp-symlink body after that tmp path is deleted", () => {
  const gone = join(tempDir(), "only.md");
  writeFileSync(gone, "from-tmp\n");
  const root = seedLinkedSkill(gone, "sibling\n");
  try {
    assert.equal(sync(cfgFor(root)), 0);
    rmSync(gone);
    assertReadableSkill(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "from-tmp\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("skill md falls back to the sibling md when the SKILL.md link is already dangling", () => {
  const root = seedLinkedSkill(join(tempDir(), "missing.md"), "sibling\n");
  try {
    assert.equal(sync(cfgFor(root)), 0);
    assertReadableSkill(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "sibling\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("local source fills the target and gitignore", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(join(root, ".public-ai", "AGENTS.md"), "utf8"), "agents-v1\n");
    assert.equal(readFileSync(join(root, ".public-ai", "rules", "sample.md"), "utf8"), "rule-v1\n");
    assert.equal(readFileSync(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "utf8"), "skill-v1\n");
    assert.match(readFileSync(join(root, ".gitignore"), "utf8"), /^\/\.public-ai\/$/m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("second sync replaces the tree", () => {
  const root = seedConsumer();
  try {
    sync(cfgFor(root));
    writeTree(join(root, "ai-source"), {
      "AGENTS.md": "agents-v2\n",
      "rules/extra.md": "extra\n",
    });
    rmSync(join(root, "ai-source", "skills"), { recursive: true, force: true });
    assert.equal(sync(cfgFor(root)), 0);
    assert.equal(readFileSync(join(root, ".public-ai", "AGENTS.md"), "utf8"), "agents-v2\n");
    assert.equal(readFileSync(join(root, ".public-ai", "rules", "extra.md"), "utf8"), "extra\n");
    assert.equal(listFiles(join(root, ".public-ai")).includes("skills/demo/SKILL.md"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("escape-only path list still receives required core paths", () => {
  const root = seedConsumer();
  try {
    const cfg = cfgFor(root, { PUBLIC_AI_SYNC_PATHS: "../escape,foo/../../outside" });
    assert.ok(cfg.paths.includes("AGENTS.md"));
    assert.ok(cfg.paths.includes("skills"));
    const result = spawnSync(process.execPath, [BIN], {
      encoding: "utf8",
      env: envFrom(cfg, "../escape,foo/../../outside"),
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /skipping paths that leave the consumer root/);
    assert.match(result.stderr, /adding required paths omitted from publicAiSync.paths/);
    assert.equal(existsSync(join(root, ".public-ai", "AGENTS.md")), true);
    assert.equal(existsSync(join(root, ".public-ai", "skills", "demo", "SKILL.md")), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("strict escape-only path list does not copy defaults", () => {
  const root = seedConsumer();
  try {
    const cfg = cfgFor(root, {
      PUBLIC_AI_SYNC_PATHS: "../escape,foo/../../outside",
      PUBLIC_AI_SYNC_STRICT_PATHS: "1",
    });
    assert.deepEqual(cfg.paths, []);
    const result = spawnSync(process.execPath, [BIN], {
      encoding: "utf8",
      env: {
        ...envFrom(cfg, "../escape,foo/../../outside"),
        PUBLIC_AI_SYNC_STRICT_PATHS: "1",
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no files in the configured paths/);
    assert.equal(existsSync(join(root, ".public-ai")), false);
    assert.equal(existsSync(join(root, "rules")), false);
    assert.equal(existsSync(join(root, "skills")), false);
    assert.equal(existsSync(join(root, ".claude")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("empty source leaves the target", () => {
  const root = seedConsumer();
  try {
    sync(cfgFor(root));
    const empty = join(root, "empty");
    mkdirSync(empty);
    const cfg = cfgFor(root, { PUBLIC_AI_SYNC_SOURCE: empty });
    const result = spawnSync(process.execPath, [BIN], { encoding: "utf8", env: envFrom(cfg) });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no files in the configured paths/);
    assert.equal(readFileSync(join(root, ".public-ai", "AGENTS.md"), "utf8"), "agents-v1\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("failed fetch leaves the target", () => {
  const root = seedConsumer();
  try {
    sync(cfgFor(root));
    const cfg = cfgFor(root, { PUBLIC_AI_SYNC_SOURCE: "https://127.0.0.1:1/no-such-public-ai" });
    const result = spawnSync(process.execPath, [BIN], { encoding: "utf8", env: envFrom(cfg) });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /failed to fetch/);
    assert.equal(readFileSync(join(root, ".public-ai", "AGENTS.md"), "utf8"), "agents-v1\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("skip env does not write a target", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root, { PUBLIC_AI_SYNC_SKIP: "1" })), 0);
    assert.equal(listFiles(join(root, ".public-ai")).length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("global npm install skips the consumer sync", () => {
  const root = seedConsumer();
  try {
    assert.equal(sync(cfgFor(root, { npm_config_global: "true" })), 0);
    assert.equal(listFiles(join(root, ".public-ai")).length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("nextSharedVersion increments the patch", () => {
  assert.equal(nextSharedVersion(["9.9.9"]), "9.9.10");
});

test("bump dry-run prints the next shared version", () => {
  const out = join(tempDir(), "github-output");
  writeFileSync(out, "");
  const result = spawnSync(process.execPath, [BUMP, "--dry-run"], {
    encoding: "utf8",
    env: { ...process.env, GITHUB_OUTPUT: out },
    cwd: ROOT,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /next version \d+\.\d+\.\d+/);
  assert.match(readFileSync(out, "utf8"), /^version=\d+\.\d+\.\d+$/m);
});

test("bump script does not publish", () => {
  const src = readFileSync(BUMP, "utf8");
  assert.equal(src.includes("npm publish"), false);
});

test("release npm job drops an empty auth token and keeps the registry", () => {
  const yaml = readFileSync(join(ROOT, ".github", "workflows", "release.yml"), "utf8");
  const npmrc = join(tempDir(), ".npmrc");
  writeFileSync(npmrc, "//registry.npmjs.org/:_authToken=\nregistry=https://registry.npmjs.org/\n");
  const step = yaml.match(/name: Drop empty npm auth token\n\s+run: (.+)/);
  assert.ok(step, "token step missing");
  const result = spawnSync("bash", ["-c", step[1]], {
    encoding: "utf8",
    env: { ...process.env, NPM_CONFIG_USERCONFIG: npmrc },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(npmrc, "utf8").includes("_authToken"), false);
  assert.match(readFileSync(npmrc, "utf8"), /registry=https:\/\/registry\.npmjs\.org\//);
  assert.match(yaml, /registry-url: "https:\/\/registry\.npmjs\.org"/);
});

function seedDomainConsumer() {
  const root = tempDir();
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "demo-app" }));
  writeTree(join(root, "ai-source"), {
    "AGENTS.md": "agents-v1\n",
    "shared/sample.md": "rule-v1\n",
    "life/demo/SKILL.md": "skill-v1\n",
    "repo/setup-repo/assets/skills-manifest.json": "{}\n",
  });
  return root;
}

function seedLinkedSkill(skillTarget, siblingBody) {
  const root = tempDir();
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "demo-app" }));
  writeTree(join(root, "ai-source"), {
    "AGENTS.md": "agents-v1\n",
    "shared/sample.md": "rule-v1\n",
    "life/demo/demo.md": siblingBody,
    "repo/setup-repo/assets/skills-manifest.json": "{}\n",
  });
  symlinkSync(skillTarget, join(root, "ai-source", "life", "demo", "SKILL.md"));
  return root;
}

function assertReadableSkill(path, body) {
  assert.equal(readFileSync(path, "utf8"), body);
  if (!lstatSync(path).isSymbolicLink()) return;
  const target = readlinkSync(path);
  assert.equal(target.startsWith("/"), false, target);
  assert.equal(existsSync(join(dirname(path), target)), true, target);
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

function cfgFor(root, extra = {}) {
  return loadConfig({
    ...process.env,
    PUBLIC_AI_SYNC_SKIP: "",
    npm_config_global: "",
    PUBLIC_AI_SYNC_ROOT: root,
    PUBLIC_AI_SYNC_SOURCE: join(root, "ai-source"),
    PUBLIC_AI_SYNC_TARGET: ".public-ai",
    PUBLIC_AI_SYNC_PATHS: "rules,skills,AGENTS.md",
    PUBLIC_AI_SYNC_REF: "main",
    ...extra,
  });
}

function envFrom(cfg, paths = cfg.paths.join(",")) {
  return {
    ...process.env,
    PUBLIC_AI_SYNC_SKIP: "",
    npm_config_global: "",
    PUBLIC_AI_SYNC_ROOT: cfg.root,
    PUBLIC_AI_SYNC_SOURCE: cfg.source,
    PUBLIC_AI_SYNC_TARGET: cfg.targetRel,
    PUBLIC_AI_SYNC_PATHS: paths,
    PUBLIC_AI_SYNC_REF: cfg.ref,
  };
}

function writeTree(dir, files) {
  for (const [rel, body] of Object.entries(files)) {
    const path = join(dir, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), "pai-"));
}
