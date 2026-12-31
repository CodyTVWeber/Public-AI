import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const check = path.join(here, "..", "check-restrictions.mjs");
const classify = path.join(here, "..", "classify-tier.sh");
const propose = path.join(here, "..", "propose-restriction.mjs");
const validBody = [
  "min_risk: high",
  "reason: orders table is large",
  "source: ledger fingerprint fp-orders",
  "table: orders",
  "",
].join("\n");

describe("check-restrictions", () => {
  it("add-only accept", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody });
    const out = runCheck(repo, "main");
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).ok, true);
  });

  it("edit reject", () => {
    const repo = repoWithRestriction();
    writeFileSync(path.join(repo, ".ai/risk/restrictions/2026-12-31-orders.yml"), validBody.replace("large", "huge"));
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /edit/i);
  });

  it("delete reject", () => {
    const repo = repoWithRestriction();
    rmSync(path.join(repo, ".ai/risk/restrictions/2026-12-31-orders.yml"));
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /delete/i);
  });

  it("unknown field reject", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody + "note: extra\n" });
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /unknown/i);
  });

  it("lowering reject", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody + "allow: true\n" });
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /allow|lower/i);
  });

  it("min_risk raise-only", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody.replace("min_risk: high", "min_risk: low") });
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /min_risk/);
  });

  it("exempt field reject", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody + "exempt: docs\n" });
    const out = runCheck(repo, "main");
    assert.equal(out.status, 1);
    assert.match(out.stderr + out.stdout, /exempt|lower/i);
  });
});

describe("classify-tier restrictions", () => {
  it("path glob raises docs from low to high", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-guide.yml", text: [
      "min_risk: high",
      "reason: guide governs agents",
      "source: monitor report r1",
      "path: docs/guide.md",
      "",
    ].join("\n") });
    writeFileSync(path.join(repo, "docs/guide.md"), "hello\n");
    const tier = classifyTier(repo, ["docs/guide.md"]);
    assert.equal(tier, "high");
  });

  it("restriction cannot lower auth from high", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-auth.yml", text: [
      "min_risk: medium",
      "reason: login path stays at least medium",
      "source: ledger fingerprint fp-auth",
      "path: src/auth/login.ts",
      "",
    ].join("\n") });
    mkdirSync(path.join(repo, "src/auth"), { recursive: true });
    writeFileSync(path.join(repo, "src/auth/login.ts"), "x\n");
    const tier = classifyTier(repo, ["src/auth/login.ts"]);
    assert.equal(tier, "high");
  });

  it("add-only restriction files are low", () => {
    const repo = seededRepo();
    addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody });
    git(repo, ["add", "--", ".ai/risk/restrictions/2026-12-31-orders.yml"]);
    const out = spawnSync(classify, ["main"], { cwd: repo, encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).tier, "low");
  });

  it("modified restriction file is high", () => {
    const repo = repoWithRestriction();
    writeFileSync(path.join(repo, ".ai/risk/restrictions/2026-12-31-orders.yml"), validBody.replace("large", "huge"));
    const out = spawnSync(classify, ["main"], { cwd: repo, encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr);
    assert.equal(JSON.parse(out.stdout).tier, "high");
  });

  it("classifier script path is high", () => {
    const repo = seededRepo();
    const tier = classifyTier(repo, ["repo/ai-risk/scripts/classify-tier.sh"]);
    assert.equal(tier, "high");
  });
});

describe("propose-restriction", () => {
  it("prod failure proposes a new high restriction", () => {
    const out = spawnSync(process.execPath, [
      propose,
      "--event", "prod-failure",
      "--fingerprint", "fp-orders",
      "--path", "db/orders.sql",
      "--reason", "prod failure on orders",
      "--date", "2026-12-31",
    ], { encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr);
    const body = JSON.parse(out.stdout);
    assert.equal(body.path, ".ai/risk/restrictions/2026-12-31-fp-orders.yml");
    assert.match(body.text, /^min_risk: high$/m);
    assert.match(body.text, /fp-orders/);
    assert.match(body.text, /db\/orders\.sql/);
  });
});

function repoWithRestriction() {
  const repo = seededRepo();
  addRestriction(repo, { name: "2026-12-31-orders.yml", text: validBody });
  git(repo, ["add", "--", ".ai/risk/restrictions/2026-12-31-orders.yml"]);
  git(repo, ["commit", "-q", "-m", "restrict"]);
  return repo;
}

function addRestriction(repo, file) {
  const dir = path.join(repo, ".ai/risk/restrictions");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, file.name), file.text);
}

function seededRepo() {
  const repo = mkdtempSync(path.join(tmpdir(), "risk-ratchet-"));
  git(repo, ["init", "-q"]);
  git(repo, ["checkout", "-q", "-b", "main"]);
  writeFileSync(path.join(repo, "README.md"), "x\n");
  mkdirSync(path.join(repo, "docs"), { recursive: true });
  git(repo, ["add", "--", "."]);
  git(repo, ["commit", "-q", "-m", "base"]);
  return repo;
}

function runCheck(repo, base) {
  return spawnSync(process.execPath, [check, base], { cwd: repo, encoding: "utf8" });
}

function classifyTier(repo, files) {
  const out = spawnSync(classify, ["--files", ...files], { cwd: repo, encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
  return JSON.parse(out.stdout).tier;
}

function git(cwd, args) {
  execFileSync("git", ["-c", "user.name=tester", "-c", "user.email=tester.example", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
  });
}
