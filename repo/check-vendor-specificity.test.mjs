import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { formatHit, loadConfig, scanRoot } from "./check-vendor-specificity_scan.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACK = join(HERE, "..");
const SCRIPT = join(HERE, "check-vendor-specificity.mjs");


const FAKE_RULES = [
  {
    id: "vendor-name-hosting",
    category: "vendor-name",
    pattern: "\\bacmehost\\b",
    flags: "i",
    hint: "Use a generic deploy check command",
  },
  {
    id: "vendor-secret-env",
    category: "vendor-secret",
    pattern: "\\bACMEHOST_[A-Z0-9_]{2,}\\b",
    flags: "",
    hint: "Use generic DEPLOY_TOKEN",
  },
  {
    id: "vendor-api-host",
    category: "vendor-api",
    pattern: "https?://api\\.acmehost\\.com\\b",
    flags: "i",
    hint: "Do not hard-code vendor API hosts",
  },
];

test("blocks vendor name secret and api host hits", () => {
  const repo = makeRepo("hits");
  writeTracked({ repo, rel: "note.md", text: "wait on acmehost deploy\n" });
  writeTracked({ repo, rel: "env.txt", text: "export ACMEHOST_API_KEY=x\n" });
  writeTracked({ repo, rel: "url.txt", text: "fetch https://api.acmehost.com/v1\n" });
  writeConfig(repo, { rules: FAKE_RULES, allow: [] });
  const hits = scanAll(repo);
  assert.ok(hits.some((row) => row.ruleId === "vendor-name-hosting" && row.file === "note.md"));
  assert.ok(hits.some((row) => row.ruleId === "vendor-secret-env" && row.file === "env.txt"));
  assert.ok(hits.some((row) => row.ruleId === "vendor-api-host" && row.file === "url.txt"));
  assert.ok(hits.length >= 3);
  assert.match(formatHit(hits[0]), /: vendor-name-hosting|: vendor-secret-env|: vendor-api-host/);
  cleanup(repo);
});

test("path allowlist with reason skips matching rule", () => {
  const repo = makeRepo("allow-path");
  writeTracked({ repo, rel: "docs/ci.md", text: "runs on acmehost\n" });
  writeConfig(repo, {
    rules: FAKE_RULES,
    allow: [
      {
        id: "ci-docs",
        path: "^docs/",
        rules: ["vendor-name-hosting"],
        reason: "CI docs name the forge under review",
      },
    ],
  });
  assert.equal(scanAll(repo).length, 0);
  cleanup(repo);
});

test("inline marker with reason skips that rule on the line", () => {
  const repo = makeRepo("allow-inline");
  writeTracked({
    repo,
    rel: "note.md",
    text: "acmehost only  vendor-allow: vendor-name-hosting — forge docs need the product name\n",
  });
  writeConfig(repo, { rules: FAKE_RULES, allow: [] });
  assert.equal(scanAll(repo).length, 0);
  cleanup(repo);
});

test("config file path is excluded even when it embeds patterns", () => {
  const repo = makeRepo("config-exclude");
  writeTracked({ repo, rel: "ok.md", text: "generic text\n" });
  writeConfig(repo, {
    configPath: "repo/vendor-patterns.json",
    rules: FAKE_RULES,
    allow: [],
  });
  assert.equal(scanAll(repo).length, 0);
  cleanup(repo);
});

test("CLI exits 1 on hits and 0 when clean", () => {
  const dirty = makeRepo("cli-dirty");
  writeTracked({ repo: dirty, rel: "x.md", text: "acmehost\n" });
  writeConfig(dirty, { rules: FAKE_RULES, allow: [] });
  const bad = runCli(dirty);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /vendor-name-hosting/);
  cleanup(dirty);

  const clean = makeRepo("cli-clean");
  writeTracked({ repo: clean, rel: "x.md", text: "generic\n" });
  writeConfig(clean, { rules: FAKE_RULES, allow: [] });
  assert.equal(runCli(clean).status, 0);
  cleanup(clean);
});

test("pack config loads and lists required categories", () => {
  const config = loadConfig(PACK);
  const cats = new Set(config.rules.map((row) => row.category));
  for (const need of ["vendor-name", "vendor-api", "vendor-secret", "vendor-sdk", "project-id"]) {
    assert.ok(cats.has(need), `missing category ${need}`);
  }
  for (const row of config.allows) {
    assert.ok(row.reason && row.path, "allow entries need path and reason");
  }
});

function scanAll(repo) {
  const config = loadConfig(repo, "repo/vendor-patterns.json");
  return scanRoot({ root: repo, config, mode: { kind: "all" } });
}

function runCli(repo) {
  return spawnSync(process.execPath, [SCRIPT, "--root", repo, "--all"], {
    encoding: "utf8",
  });
}

function writeConfig(repo, body) {
  const payload = {
    configPath: "repo/vendor-patterns.json",
    extensions: [".md", ".txt", ".json"],
    skipPath: "(^|/)(\\.git)(/|$)",
    inlineMarker: "vendor-allow:\\s*([a-z0-9-]+)\\s+[—\\-]{1,2}\\s+(\\S.+)$",
    ...body,
  };
  writeFileSync(join(repo, "repo", "vendor-patterns.json"), `${JSON.stringify(payload, null, 2)}\n`);
  git(repo, ["add", "repo/vendor-patterns.json"]);
  git(repo, ["commit", "-qm", "config"]);
}

function writeTracked(spec) {
  const full = join(spec.repo, spec.rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, spec.text);
  git(spec.repo, ["add", spec.rel]);
  git(spec.repo, ["commit", "-qm", `add ${spec.rel}`]);
}

function makeRepo(label) {
  const repo = mkdtempSync(join(tmpdir(), `vendor-${label}-`));
  mkdirSync(join(repo, "repo"), { recursive: true });
  git(repo, ["init", "-q"]);
  git(repo, ["config", "user.email", ["t", "example.test"].join("@")]);
  git(repo, ["config", "user.name", "t"]);
  writeFileSync(join(repo, "README.md"), "init\n");
  git(repo, ["add", "README.md"]);
  git(repo, ["commit", "-qm", "init"]);
  return repo;
}

function git(repo, args) {
  const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
}

function cleanup(repo) {
  rmSync(repo, { recursive: true, force: true });
}
