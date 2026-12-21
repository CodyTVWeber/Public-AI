import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHELL = join(ROOT, "shared", "check-default-deny.sh");

function repoWithSql(sql, extra) {
  const dir = mkdtempSync(join(tmpdir(), "default-deny-"));
  gitInit(dir);
  mkdirSync(join(dir, "db", "migrations"), { recursive: true });
  writeFileSync(join(dir, "db", "migrations", "001_init.sql"), sql);
  if (extra) extra(dir);
  spawnSync("git", ["add", "--", "."], { cwd: dir });
  return dir;
}

function gitInit(dir) {
  const run = (args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  run(["init", "-q"]);
  run(["config", "user.name", "tester"]);
  run(["config", "user.email", "tester@example.com"]);
  run(["config", "commit.gpgsign", "false"]);
}

function runCheck(dir, ...args) {
  return spawnSync(SHELL, args, { cwd: dir, encoding: "utf8" });
}

test("AC-8 create table without row security fails", () => {
  const dir = repoWithSql("create table notes (id int);\n");
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /notes/);
});

test("AC-8 create table with enable row security passes", () => {
  const dir = repoWithSql(
    "create table notes (id int);\nalter table notes enable row level security;\n",
  );
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("AC-8 disable row security fails", () => {
  const dir = repoWithSql(
    "create table notes (id int);\nalter table notes enable row level security;\nalter table notes disable row level security;\n",
  );
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 1, out.stdout + out.stderr);
});

test("AC-8 grant to anon fails", () => {
  const dir = repoWithSql(
    "create table notes (id int);\nalter table notes enable row level security;\ngrant select on notes to anon;\n",
  );
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 1, out.stdout + out.stderr);
});

test("AC-8 grant to public fails", () => {
  const dir = repoWithSql(
    "create table notes (id int);\nalter table notes enable row level security;\ngrant select on notes to public;\n",
  );
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 1, out.stdout + out.stderr);
});

test("AC-8 opt-in file allows named table grant", () => {
  const dir = repoWithSql(
    "create table notes (id int);\nalter table notes enable row level security;\ngrant select on notes to anon;\n",
    (root) => {
      mkdirSync(join(root, ".ai"), { recursive: true });
      writeFileSync(join(root, ".ai", "secure-opt-in.json"), '{"tables":["notes"]}\n');
    },
  );
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("AC-8 no sql files exits 0", () => {
  const dir = mkdtempSync(join(tmpdir(), "default-deny-empty-"));
  gitInit(dir);
  writeFileSync(join(dir, "README.md"), "docs\n");
  spawnSync("git", ["add", "--", "."], { cwd: dir });
  const out = runCheck(dir, "--all");
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("AC-8 usage on bad flag", () => {
  const dir = mkdtempSync(join(tmpdir(), "default-deny-usage-"));
  gitInit(dir);
  const out = runCheck(dir, "--bogus");
  assert.equal(out.status, 2);
});

test("AC-8 help exits 0", () => {
  const out = spawnSync(SHELL, ["--help"], { encoding: "utf8" });
  assert.equal(out.status, 0);
  assert.match(out.stdout, /Usage:/);
});

test("AC-8 staged create without rls fails", () => {
  const dir = repoWithSql("create table notes (id int);\n");
  const out = runCheck(dir, "--staged");
  assert.equal(out.status, 1, out.stdout + out.stderr);
});
