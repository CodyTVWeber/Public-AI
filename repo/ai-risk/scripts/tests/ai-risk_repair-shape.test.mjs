import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { classifyFiles } from "../ai-risk_classify-shape.mjs";
import {
  evaluateRepair,
  hasRepairApproval,
  repairMissing,
  repairShape,
} from "../ai-risk_repair-shape.mjs";

const TRAILERS = "Repair-Approved-By: owner\nBackup: backup-ref-1\n";

test("trailers require both approval and backup", () => {
  assert.equal(hasRepairApproval(""), false);
  assert.equal(hasRepairApproval("Repair-Approved-By: owner\n"), false);
  assert.equal(hasRepairApproval("Backup: x\n"), false);
  assert.equal(hasRepairApproval(TRAILERS), true);
  assert.deepEqual(repairMissing("Repair-Approved-By: owner\n"), ["Backup"]);
});

test("new additive migration is not a repair", async () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "002_add.sql"), "ALTER TABLE items ADD COLUMN note text;\n");
  git(repo, ["add", migRel("002_add.sql")]);
  git(repo, ["commit", "-q", "-m", "add"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("002_add.sql")],
  });
  assert.equal(rows[0].tier, "low");
  assert.match(rows[0].why, /additive/);
  const gate = evaluateRepair({
    root: repo,
    base: "HEAD~1",
    files: [migRel("002_add.sql")],
    declare: "",
    stack: stack(),
  });
  assert.equal(gate.ok, true);
  assert.equal(gate.repair, false);
  rmSync(repo, { recursive: true, force: true });
});

test("edit of committed migration is high repair", async () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "001_items.sql"), "CREATE TABLE items (id integer);\n");
  git(repo, ["add", migRel("001_items.sql")]);
  git(repo, ["commit", "-q", "-m", "edit"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("001_items.sql")],
  });
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /repair/);
  rmSync(repo, { recursive: true, force: true });
});

test("repair without trailers fails the gate", () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "001_items.sql"), "CREATE TABLE items (id integer);\n");
  git(repo, ["add", migRel("001_items.sql")]);
  git(repo, ["commit", "-q", "-m", "edit"]);
  const gate = evaluateRepair({
    root: repo,
    base: "HEAD~1",
    files: [migRel("001_items.sql")],
    declare: "",
    stack: stack(),
  });
  assert.equal(gate.ok, false);
  assert.equal(gate.repair, true);
  assert.deepEqual(gate.missing, ["Repair-Approved-By", "Backup"]);
  rmSync(repo, { recursive: true, force: true });
});

test("repair with both trailers passes as high", async () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "001_items.sql"), "CREATE TABLE items (id integer);\n");
  git(repo, ["add", migRel("001_items.sql")]);
  git(repo, ["commit", "-q", "-m", "edit"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("001_items.sql")],
    declare: TRAILERS,
  });
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /repair/);
  const gate = evaluateRepair({
    root: repo,
    base: "HEAD~1",
    files: [migRel("001_items.sql")],
    declare: TRAILERS,
    stack: stack(),
  });
  assert.equal(gate.ok, true);
  assert.equal(gate.approved, true);
  rmSync(repo, { recursive: true, force: true });
});

test("delete of committed migration is repair", () => {
  const repo = seedRepo();
  git(repo, ["rm", "-q", migRel("001_items.sql")]);
  git(repo, ["commit", "-q", "-m", "delete"]);
  const shape = repairShape({
    path: migRel("001_items.sql"),
    text: "deleted file mode 100644\n",
    stack: stack(),
  });
  assert.equal(shape.tier, "high");
  rmSync(repo, { recursive: true, force: true });
});

test("migration repair command in a script is repair", () => {
  const shape = repairShape({
    path: "scripts/fix-history.sh",
    text: "new file\n+tool migration repair --status applied 20240101000000\n",
    stack: stack(),
  });
  assert.equal(shape.tier, "high");
  assert.match(shape.why, /repair/);
});

test("history table write in sql is repair", () => {
  const shape = repairShape({
    path: "scripts/fix.sql",
    text: "new file\n+DELETE FROM schema_migrations WHERE version = '1';\n",
    stack: stack(),
  });
  assert.equal(shape.tier, "high");
});

function seedRepo() {
  const repo = mkdtempSync(join(tmpdir(), "repair-"));
  git(repo, ["init", "-q"]);
  git(repo, ["config", "user.email", "tester.example"]);
  git(repo, ["config", "user.name", "tester"]);
  git(repo, ["config", "commit.gpgsign", "false"]);
  mkdirSync(join(repo, "db", "migrations"), { recursive: true });
  writeFileSync(join(repo, "README.md"), "seed\n");
  writeFileSync(migFile(repo, "001_items.sql"), "CREATE TABLE items (id integer);\nALTER TABLE items ENABLE ROW LEVEL SECURITY;\n");
  git(repo, ["add", "."]);
  git(repo, ["commit", "-q", "-m", "base"]);
  return repo;
}

function stack() {
  return {
    migrationDirs: ["db/migrations", "db/migrate", "prisma/migrations"],
    migrationHistoryTable: "schema_migrations",
  };
}

function migRel(name) {
  return ["db", "migrations", name].join("/");
}

function migFile(repo, name) {
  return join(repo, "db", "migrations", name);
}

function git(repo, args) {
  const run = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
}
