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
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../lib/config.mjs";
import {
  DEFAULT_NEUTRAL_DIR,
  DEFAULT_VENDORS,
  defaultPathsFor,
} from "../lib/vendors.mjs";
import { sync } from "../lib/run.mjs";

const DEFAULT_PATHS = defaultPathsFor(DEFAULT_VENDORS, DEFAULT_NEUTRAL_DIR);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const ACME = { name: "acme", entry: "ACME.md", dir: ".acme", what: "Acme redirect" };

test("default vendor table keeps Claude and Gemini", () => {
  const root = seed({});
  try {
    const cfg = cfgOf(root);
    assert.deepEqual(cfg.vendors, DEFAULT_VENDORS);
    assert.deepEqual(cfg.paths, DEFAULT_PATHS);
    for (const rel of ["CLAUDE.md", "GEMINI.md", ".ai", ".claude"]) assert.ok(cfg.paths.includes(rel), rel);
    assert.deepEqual(cfg.mergeTops, ["scripts", ".ai", ".claude"]);
    assert.equal(cfg.neutralDir, ".ai");
    assert.deepEqual(cfg.neutralLinks, [".claude"]);
  } finally {
    cleanup(root);
  }
});

test("package field adds a vendor row as data only", () => {
  const root = seed({ publicAiSync: { vendors: [ACME] } });
  try {
    const cfg = cfgOf(root);
    assert.ok(cfg.paths.includes("ACME.md"));
    assert.ok(cfg.paths.includes(".acme"));
    assert.ok(cfg.mergeTops.includes(".acme"));
    assert.ok(cfg.paths.includes("CLAUDE.md"));
  } finally {
    cleanup(root);
  }
});

test("env vendor rows win over the package field", () => {
  const root = seed({ publicAiSync: { vendors: [ACME] } });
  try {
    const rows = JSON.stringify([{ name: "zed", entry: "ZED.md" }]);
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_VENDORS: rows });
    assert.ok(cfg.paths.includes("ZED.md"));
    assert.equal(cfg.paths.includes("ACME.md"), false);
  } finally {
    cleanup(root);
  }
});

test("a row with a default name overrides that vendor", () => {
  const root = seed({});
  try {
    const rows = JSON.stringify([{ name: "gemini", entry: "GEMINI-RULES.md" }]);
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_VENDORS: rows });
    assert.ok(cfg.paths.includes("GEMINI-RULES.md"));
    assert.equal(cfg.paths.includes("GEMINI.md"), false);
    assert.equal(cfg.vendors.length, DEFAULT_VENDORS.length);
  } finally {
    cleanup(root);
  }
});

test("invalid vendor rows are ignored", () => {
  const root = seed({});
  try {
    const rows = JSON.stringify([
      null,
      { entry: "NONAME.md" },
      { name: "esc", entry: "../out.md", dir: "/abs" },
    ]);
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_VENDORS: rows });
    assert.equal(cfg.paths.includes("NONAME.md"), false);
    assert.equal(cfg.paths.includes("../out.md"), false);
    assert.equal(cfg.paths.includes("/abs"), false);
    assert.equal(cfgOf(root, { PUBLIC_AI_SYNC_VENDORS: "{bad" }).vendors.length, DEFAULT_VENDORS.length);
  } finally {
    cleanup(root);
  }
});

test("explicit paths still receive required core and vendor rows", () => {
  const root = seed({ publicAiSync: { vendors: [ACME] } });
  try {
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_PATHS: "rules,AGENTS.md" });
    for (const rel of ["rules", "AGENTS.md", "skills", "shared", "repo", "understand", "CLAUDE.md", "GEMINI.md", ".claude", "ACME.md"]) {
      assert.ok(cfg.paths.includes(rel), rel);
    }
  } finally {
    cleanup(root);
  }
});

test("strict paths ignore vendor rows", () => {
  const root = seed({ publicAiSync: { vendors: [ACME] } });
  try {
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_PATHS: "rules,AGENTS.md", PUBLIC_AI_SYNC_STRICT_PATHS: "1" });
    assert.deepEqual(cfg.paths, ["rules", "AGENTS.md"]);
  } finally {
    cleanup(root);
  }
});

test("vendors false omits vendor entry files", () => {
  const root = seed({ publicAiSync: { vendors: false } });
  try {
    const cfg = cfgOf(root);
    assert.equal(cfg.paths.includes("CLAUDE.md"), false);
    assert.equal(cfg.paths.includes("GEMINI.md"), false);
    assert.equal(cfg.paths.includes(".claude"), false);
    assert.ok(cfg.paths.includes("AGENTS.md"));
    assert.ok(cfg.paths.includes("shared"));
    assert.ok(cfg.paths.includes("repo"));
  } finally {
    cleanup(root);
  }
});

test("sync links a configured vendor entry and merges its dir", () => {
  const root = seed({ publicAiSync: { vendors: [ACME] } });
  try {
    writeTree(join(root, "ai-source"), {
      "AGENTS.md": "agents\n",
      "ACME.md": "@AGENTS.md\n",
      ".acme/hooks.json": "{}\n",
    });
    mkdirSync(join(root, ".acme"));
    writeFileSync(join(root, ".acme", "mine.json"), "mine\n");
    assert.equal(sync(cfgOf(root)), 0);
    assert.equal(readlinkSync(join(root, "ACME.md")), ".public-ai/ACME.md");
    assert.equal(lstatSync(join(root, ".acme")).isSymbolicLink(), false);
    assert.equal(lstatSync(join(root, ".acme", "hooks.json")).isSymbolicLink(), true);
    assert.equal(readFileSync(join(root, ".acme", "mine.json"), "utf8"), "mine\n");
    assert.match(readFileSync(join(root, ".gitignore"), "utf8"), /^\/ACME\.md$/m);
  } finally {
    cleanup(root);
  }
});

test("neutral dir becomes the real dir and the vendor dir links to it", () => {
  const root = seed({});
  try {
    writeTree(join(root, "ai-source"), {
      "AGENTS.md": "agents\n",
      ".ai/rules/sample.md": "rule\n",
    });
    const cfg = cfgOf(root, { PUBLIC_AI_SYNC_NEUTRAL_DIR: ".ai" });
    assert.deepEqual(cfg.neutralLinks, [".claude"]);
    assert.equal(sync(cfg), 0);
    assert.equal(lstatSync(join(root, ".ai")).isSymbolicLink(), false);
    assert.equal(lstatSync(join(root, ".ai", "rules")).isSymbolicLink(), true);
    assert.equal(readlinkSync(join(root, ".claude")), ".ai");
    assert.match(readFileSync(join(root, ".gitignore"), "utf8"), /^\/\.claude$/m);
  } finally {
    cleanup(root);
  }
});

test("a real vendor dir is not replaced by the neutral link", () => {
  const root = seed({});
  try {
    writeTree(join(root, "ai-source"), { ".ai/rules/sample.md": "rule\n" });
    mkdirSync(join(root, ".claude"));
    writeFileSync(join(root, ".claude", "mine.json"), "mine\n");
    assert.equal(sync(cfgOf(root, { PUBLIC_AI_SYNC_NEUTRAL_DIR: ".ai" })), 0);
    assert.equal(lstatSync(join(root, ".claude")).isSymbolicLink(), false);
    assert.equal(readFileSync(join(root, ".claude", "mine.json"), "utf8"), "mine\n");
  } finally {
    cleanup(root);
  }
});

test("the neutral link is dropped when the neutral dir is no longer wired", () => {
  const root = seed({});
  try {
    writeTree(join(root, "ai-source"), { ".ai/rules/sample.md": "rule\n", "AGENTS.md": "a\n" });
    assert.equal(sync(cfgOf(root, { PUBLIC_AI_SYNC_NEUTRAL_DIR: ".ai" })), 0);
    assert.equal(existsSync(join(root, ".claude")), true);
    const narrower = cfgOf(root, { PUBLIC_AI_SYNC_PATHS: "AGENTS.md", PUBLIC_AI_SYNC_STRICT_PATHS: "1" });
    assert.equal(sync(narrower), 0);
    assert.equal(existsSync(join(root, ".claude")), false);
  } finally {
    cleanup(root);
  }
});

test("release workflow triggers on every default path", () => {
  const yaml = readFileSync(join(ROOT, ".github", "workflows", "release.yml"), "utf8");
  const triggers = [...yaml.matchAll(/^\s+- "([^"!][^"]*)"$/gm)].map((m) => m[1]);
  for (const rel of DEFAULT_PATHS) {
    const covered = triggers.includes(rel) || triggers.includes(`${rel}/**`);
    assert.ok(covered, `${rel} missing from workflow paths`);
  }
  assert.ok(triggers.includes(`${DEFAULT_NEUTRAL_DIR}/**`));
});

function seed(pkgExtra) {
  const root = mkdtempSync(join(tmpdir(), "pai-vendor-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "demo-app", ...pkgExtra }));
  writeTree(join(root, "ai-source"), { "AGENTS.md": "agents\n" });
  return root;
}

function cfgOf(root, extra = {}) {
  return loadConfig({
    ...process.env,
    PUBLIC_AI_SYNC_SKIP: "",
    PUBLIC_AI_SYNC_SKIP_HOOKS: "1",
    PUBLIC_AI_SYNC_ROOT: root,
    PUBLIC_AI_SYNC_SOURCE: join(root, "ai-source"),
    PUBLIC_AI_SYNC_TARGET: ".public-ai",
    PUBLIC_AI_SYNC_PATHS: "",
    PUBLIC_AI_SYNC_VENDORS: "",
    PUBLIC_AI_SYNC_NEUTRAL_DIR: "",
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

function cleanup(root) {
  rmSync(root, { recursive: true, force: true });
}
