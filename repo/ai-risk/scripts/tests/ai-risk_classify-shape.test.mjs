import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { classifyFiles } from "../ai-risk_classify-shape.mjs";
import { DEFAULT_STACK_PATHS } from "../../../../shared/stack-paths.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const HELPER = join(HERE, "../ai-risk_classify-shape.mjs");

test("additive table with row level security is low", async () => {
  const row = await classifySql("CREATE TABLE items (id integer);\nALTER TABLE items ENABLE ROW LEVEL SECURITY;\n");
  assert.equal(row.tier, "low");
  assert.match(row.why, /additive/);
});

test("nullable column is low", async () => {
  const row = await classifySql("ALTER TABLE items ADD COLUMN note text;\n");
  assert.equal(row.tier, "low");
  assert.match(row.why, /additive/);
});

test("not null with default is high", async () => {
  const row = await classifySql("ALTER TABLE items ADD COLUMN code text NOT NULL DEFAULT '';\n-- rollback: drop\n");
  assert.equal(row.tier, "high");
  assert.match(row.why, /NOT NULL/);
});

test("drop is high", async () => {
  assert.equal((await classifySql("DROP TABLE items;\n-- rollback: create\n")).tier, "high");
});

test("rename is high", async () => {
  assert.equal((await classifySql("ALTER TABLE items RENAME COLUMN n TO b;\n-- rollback: rename\n")).tier, "high");
});

test("missing row level security is high", async () => {
  const rows = await withSql("CREATE TABLE items (id integer);\n");
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /row level security/);
});

test("two additive migrations with row level security are low", async () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "a.sql"), "CREATE TABLE a (id integer);\nALTER TABLE a ENABLE ROW LEVEL SECURITY;\n");
  writeFileSync(migFile(repo, "b.sql"), "CREATE TABLE b (id integer);\nALTER TABLE b ENABLE ROW LEVEL SECURITY;\n");
  git(repo, ["add", "db/migrations"]);
  git(repo, ["commit", "-q", "-m", "two"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("a.sql"), migRel("b.sql")],
  });
  assert.equal(rows[0].tier, "low");
  assert.equal(rows[1].tier, "low");
  rmSync(repo, { recursive: true, force: true });
});

test("down file with drop is high", async () => {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "items.sql"), "CREATE TABLE items (id integer);\nALTER TABLE items ENABLE ROW LEVEL SECURITY;\n");
  writeFileSync(migFile(repo, "items.down.sql"), "DROP TABLE items;\n");
  git(repo, ["add", "db/migrations"]);
  git(repo, ["commit", "-q", "-m", "down"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("items.sql"), migRel("items.down.sql")],
  });
  assert.equal(rows[1].tier, "high");
  assert.match(rows[1].why, /drop/);
  rmSync(repo, { recursive: true, force: true });
});

test("protected workflow stays high", async () => {
  const repo = seedRepo();
  mkdirSync(join(repo, ".github/workflows"), { recursive: true });
  writeFileSync(join(repo, ".github/workflows/ci.yml"), "on: push\n");
  git(repo, ["add", ".github/workflows/ci.yml"]);
  git(repo, ["commit", "-q", "-m", "ci"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [".github/workflows/ci.yml"],
  });
  assert.equal(rows[0].tier, "high");
  assert.match(rows[0].why, /protected/);
  rmSync(repo, { recursive: true, force: true });
});

test("env example is not protected", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, ".env.example"), "X=1\n");
  git(repo, ["add", ".env.example"]);
  git(repo, ["commit", "-q", "-m", "example"]);
  const rows = await classifyFiles({ root: repo, base: "HEAD~1", files: [".env.example"] });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("new file with no callers is low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/fresh.ts"), "export function unused() { return 1; }\n");
  git(repo, ["add", "src/fresh.ts"]);
  git(repo, ["commit", "-q", "-m", "fresh"]);
  const rows = await classifyFiles({ root: repo, base: "HEAD~1", files: ["src/fresh.ts"] });
  assert.equal(rows[0].tier, "low");
  rmSync(repo, { recursive: true, force: true });
});

test("edit of existing app file stays unknown", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/app.ts"), "export const n = 2;\n");
  git(repo, ["add", "src/app.ts"]);
  git(repo, ["commit", "-q", "-m", "edit"]);
  const rows = await classifyFiles({ root: repo, base: "HEAD~1", files: ["src/app.ts"] });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("deleted unused file without contract trailer stays unknown", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  git(repo, ["add", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "gone"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "drop"]);
  const rows = await classifyFiles({ root: repo, base: "HEAD~1", files: ["src/gone.ts"] });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("deleted unused file with contract trailer is low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/gone.ts"), "export const gone = 1;\n");
  git(repo, ["add", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "gone"]);
  git(repo, ["rm", "-q", "src/gone.ts"]);
  git(repo, ["commit", "-q", "-m", "drop"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: ["src/gone.ts"],
    declare: "Graceful-Step: contract (#42)\n",
  });
  assert.equal(rows[0].tier, "low");
  assert.match(rows[0].why, /contract/);
  rmSync(repo, { recursive: true, force: true });
});

test("flag flip is low", async () => {
  const repo = seedRepo();
  writeFileSync(join(repo, "src/flags.ts"), "export const featureFlag = false;\n");
  git(repo, ["add", "src/flags.ts"]);
  git(repo, ["commit", "-q", "-m", "flag"]);
  writeFileSync(join(repo, "src/flags.ts"), "export const featureFlag = true;\n");
  git(repo, ["add", "src/flags.ts"]);
  git(repo, ["commit", "-q", "-m", "flip"]);
  const rows = await classifyFiles({ root: repo, base: "HEAD~1", files: ["src/flags.ts"] });
  assert.equal(rows[0].tier, "low");
  rmSync(repo, { recursive: true, force: true });
});

test("unchanged path returns null", async () => {
  const repo = seedRepo();
  const rows = await classifyFiles({ root: repo, base: "HEAD", files: ["src/app.ts"] });
  assert.equal(rows[0], null);
  rmSync(repo, { recursive: true, force: true });
});

test("pack protected defaults stay aligned", () => {
  const helper = readFileSync(HELPER, "utf8");
  for (const glob of DEFAULT_STACK_PATHS.protectedPathGlobs) {
    assert.equal(helper.includes(`"${glob}"`), true, glob);
  }
});

test("cli prints json rows", () => {
  const run = spawnSync(process.execPath, [HELPER, "--root", process.cwd(), "--base", "HEAD", "--", "AGENTS.md"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
  const rows = JSON.parse(run.stdout);
  assert.equal(rows[0].path, "AGENTS.md");
  assert.equal(rows[0].tier, "high");
});


async function classifySql(sql) {
  const rows = await withSql(sql);
  return rows[0];
}

async function withSql(sql) {
  const repo = seedRepo();
  writeFileSync(migFile(repo, "change.sql"), sql);
  git(repo, ["add", migRel("change.sql")]);
  git(repo, ["commit", "-q", "-m", "sql"]);
  const rows = await classifyFiles({
    root: repo,
    base: "HEAD~1",
    files: [migRel("change.sql")],
  });
  rmSync(repo, { recursive: true, force: true });
  return rows;
}

function seedRepo() {
  const repo = mkdtempSync(join(tmpdir(), "shape-"));
  git(repo, ["init", "-q"]);
  git(repo, ["config", "user.email", "tester.example"]);
  git(repo, ["config", "user.name", "tester"]);
  git(repo, ["config", "commit.gpgsign", "false"]);
  mkdirSync(join(repo, "db", "migrations"), { recursive: true });
  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(join(repo, "README.md"), "seed\n");
  writeFileSync(join(repo, "src/app.ts"), "export const n = 1;\n");
  git(repo, ["add", "."]);
  git(repo, ["commit", "-q", "-m", "base"]);
  return repo;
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
