import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHELL = join(ROOT, "shared", "check-db-outcome.sh");
const MJS = join(ROOT, "shared", "check-db-outcome.mjs");
const MIGRATION_PATH = "db/migrations/20261115120000_fetch_reviews_invoker_timeout.sql";
const BARE_MIGRATION = "20261115120000_fetch_reviews_invoker_timeout.sql";
const PRISMA_PATH = "prisma/migrations/20240101120000_init/migration.sql";

function tempDir() {
  return mkdtempSync(join(tmpdir(), "db-outcome-"));
}

function gitInit(dir) {
  const run = (args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  run(["init", "-q"]);
  run(["config", "user.name", "tester"]);
  run(["config", "user.email", "tester@example.com"]);
  run(["config", "commit.gpgsign", "false"]);
}

function seedTooling(repo) {
  mkdirSync(join(repo, "scripts", "lint"), { recursive: true });
  copyFileSync(SHELL, join(repo, "scripts", "lint", "check-db-outcome.sh"));
  copyFileSync(MJS, join(repo, "scripts", "lint", "check-db-outcome.mjs"));
  copyFileSync(join(ROOT, "shared", "git-root.mjs"), join(repo, "scripts", "lint", "git-root.mjs"));
  copyFileSync(join(ROOT, "shared", "stack-paths.mjs"), join(repo, "scripts", "lint", "stack-paths.mjs"));
  chmodSync(join(repo, "scripts", "lint", "check-db-outcome.sh"), 0o755);
}

function runCheck(repo, ...args) {
  return spawnSync(join(repo, "scripts", "lint", "check-db-outcome.sh"), args, {
    cwd: repo,
    encoding: "utf8",
  });
}

function commitAll(repo, message) {
  spawnSync("git", ["add", "-A"], { cwd: repo });
  spawnSync("git", ["commit", "-q", "-m", message], { cwd: repo });
}

test("quoted db migration path fails", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    const body = `const p = '${MIGRATION_PATH}';\nexport { p };\n`;
    writeFileSync(join(repo, "a.test.mjs"), body);
    const result = runCheck(repo);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /quotes migration file/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("quoted relative migration path fails", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    const rel = `../../${MIGRATION_PATH}`;
    writeFileSync(join(repo, "relative.test.mjs"), `const p = '${rel}';\n`);
    const result = runCheck(repo);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /20261115120000_fetch_reviews_invoker_timeout\.sql/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("quoted bare migration filename fails", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "bare.test.mjs"), `const n = "${BARE_MIGRATION}";\n`);
    const result = runCheck(repo);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /20261115120000_fetch_reviews_invoker_timeout\.sql/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("stack-paths migrationDirs extends detection", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    mkdirSync(join(repo, ".ai"), { recursive: true });
    writeFileSync(
      join(repo, ".ai", "stack-paths.json"),
      JSON.stringify({ migrationDirs: ["db/migrations", "vendor-app/migrations"] }),
    );
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(
      join(repo, "custom.test.mjs"),
      "const p = 'vendor-app/migrations/20260101120000_init.sql';\n",
    );
    const result = runCheck(repo);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /quotes migration file/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("quoted prisma migration path fails", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "prisma.test.mjs"), `const p = \`${PRISMA_PATH}\`;\n`);
    const result = runCheck(repo);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /migration\.sql/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("join without filename literal passes", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(
      join(repo, "join.test.mjs"),
      "import { join } from 'node:path';\nconst root = '/app';\nconst name = process.env.NAME;\nexport const p = join(root, 'db/migrations', name);\n",
    );
    const result = runCheck(repo);
    assert.equal(result.status, 0);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("glob pattern passes", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "glob.test.mjs"), "const g = 'db/migrations/*.sql';\n");
    const result = runCheck(repo);
    assert.equal(result.status, 0);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("clean test file passes", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "clean.test.mjs"), "import assert from 'node:assert/strict';\nassert.equal(1, 1);\n");
    const result = runCheck(repo);
    assert.equal(result.status, 0);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("bad file on base with other change passes", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "legacy.test.mjs"), `const p = '${MIGRATION_PATH}';\n`);
    commitAll(repo, "legacy bad");
    const base = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).stdout.trim();
    writeFileSync(join(repo, "other.txt"), "touch\n");
    const result = runCheck(repo, base);
    assert.equal(result.status, 0);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("staged bad test fails", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "staged.test.mjs"), `const p = '${MIGRATION_PATH}';\n`);
    spawnSync("git", ["add", "staged.test.mjs"], { cwd: repo });
    const result = runCheck(repo, "--staged");
    assert.equal(result.status, 1);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("dboutcomeexempt skips path", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    writeFileSync(join(repo, ".dboutcomeexempt"), "^staged\\.test\\.mjs$\n");
    writeFileSync(join(repo, "seed.txt"), "x\n");
    commitAll(repo, "seed");
    writeFileSync(join(repo, "staged.test.mjs"), `const p = '${MIGRATION_PATH}';\n`);
    const result = runCheck(repo);
    assert.equal(result.status, 0);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("help exits 0", () => {
  const result = spawnSync(SHELL, ["--help"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(result.status, 0);
});

test("unknown arg exits 2", () => {
  const repo = tempDir();
  try {
    gitInit(repo);
    seedTooling(repo);
    const result = runCheck(repo, "--nope");
    assert.equal(result.status, 2);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("repo self check all passes with exempt", () => {
  assert(existsSync(join(ROOT, ".dboutcomeexempt")));
  const excerpt = readFileSync(join(ROOT, ".dboutcomeexempt"), "utf8").trim();
  assert.equal(excerpt, "^shared/tests/check-db-outcome\\.test\\.mjs$");
  const result = spawnSync(SHELL, ["--all"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});