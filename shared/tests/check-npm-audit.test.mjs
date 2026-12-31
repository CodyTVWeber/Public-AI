import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultDeps, runNpmAudit } from "../check-npm-audit.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIX = join(ROOT, "shared", "tests", "fixtures", "supply-chain");

function capture() {
  let out = "";
  let err = "";
  return {
    stdout: { write(text) { out += text; } },
    stderr: { write(text) { err += text; } },
    get out() { return out; },
    get err() { return err; },
  };
}

function auditJson(opts) {
  return JSON.stringify({
    metadata: {
      vulnerabilities: {
        info: 0,
        low: opts.low || 0,
        moderate: opts.moderate || 0,
        high: opts.high || 0,
        critical: opts.critical || 0,
        total: (opts.low || 0) + (opts.moderate || 0) + (opts.high || 0) + (opts.critical || 0),
      },
    },
    vulnerabilities: opts.vulnerabilities || {},
  });
}

function run(opts) {
  const io = capture();
  const code = runNpmAudit(defaultDeps({
    argv: opts.argv,
    cwd: opts.cwd,
    stdout: io.stdout,
    stderr: io.stderr,
    spawnAudit: opts.spawnAudit,
  }));
  return { code, ...io };
}

test("clean audit exits 0", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-clean-"));
  const result = run({
    cwd,
    argv: ["--level", "high"],
    spawnAudit: () => ({
      status: 0,
      stdout: auditJson({}),
      stderr: "",
    }),
  });
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /high=0/);
});

test("at the threshold fails", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-threshold-"));
  const result = run({
    cwd,
    argv: ["--level", "high"],
    spawnAudit: () => ({
      status: 1,
      stdout: auditJson({
        high: 1,
        vulnerabilities: {
          lodash: {
            name: "lodash",
            severity: "high",
            via: [{ title: "Prototype Pollution", url: "https://example.test/adv/1", severity: "high" }],
          },
        },
      }),
      stderr: "",
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.out, /lodash high: Prototype Pollution/);
});

test("below the threshold passes", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-below-"));
  const result = run({
    cwd,
    argv: ["--level", "high"],
    spawnAudit: () => ({
      status: 1,
      stdout: auditJson({
        low: 2,
        moderate: 1,
        vulnerabilities: {
          chalk: {
            name: "chalk",
            severity: "moderate",
            via: [{ title: "ReDoS", severity: "moderate" }],
          },
        },
      }),
      stderr: "",
    }),
  });
  assert.equal(result.code, 0, result.out + result.err);
});

test("multiple dirs are audited", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-multi-"));
  mkdirSync(join(cwd, "a"));
  mkdirSync(join(cwd, "b"));
  const seen = [];
  const result = run({
    cwd,
    argv: ["--dir", "a", "--dir", "b", "--level", "critical"],
    spawnAudit: ({ cwd: dir }) => {
      seen.push(dir);
      return { status: 0, stdout: auditJson({}), stderr: "" };
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.equal(seen.length, 2);
  assert.ok(seen[0].endsWith("/a"));
  assert.ok(seen[1].endsWith("/b"));
});

test("offline skips with one line", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-off-"));
  const result = run({
    cwd,
    argv: [],
    spawnAudit: () => ({
      status: 1,
      stdout: "",
      stderr: "npm ERR! code ENOTFOUND\nnpm ERR! network request failed",
    }),
  });
  assert.equal(result.code, 0);
  assert.equal(result.out.trim(), "npm-audit: registry unreachable; skipped");
});

test("malformed JSON is an error", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-bad-"));
  const result = run({
    cwd,
    argv: [],
    spawnAudit: () => ({
      status: 1,
      stdout: "not-json{",
      stderr: "",
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /malformed JSON/);
});

test("config file sets audit dirs and level", () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm-audit-cfg-"));
  mkdirSync(join(cwd, ".ai"), { recursive: true });
  mkdirSync(join(cwd, "pkg-a"), { recursive: true });
  writeFileSync(
    join(cwd, ".ai", "supply-chain.json"),
    readConfig(),
  );
  let level = "";
  const result = run({
    cwd,
    argv: [],
    spawnAudit: (opts) => {
      level = opts.level;
      assert.ok(opts.cwd.endsWith("pkg-a"));
      return { status: 0, stdout: auditJson({}), stderr: "" };
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.equal(level, "moderate");
});

test("usage error exits 2", () => {
  const result = run({
    cwd: FIX,
    argv: ["--level", "nope"],
    spawnAudit: () => ({ status: 0, stdout: "{}", stderr: "" }),
  });
  assert.equal(result.code, 2);
  assert.match(result.err, /Usage:/);
});

function readConfig() {
  return JSON.stringify({
    audit_dirs: ["pkg-a"],
    audit_level: "moderate",
  });
}
