import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { applyMigrate, planMigrate, snapshotCompare } from "./migrate.mjs";
import { writeChecksums } from "./checksums.mjs";
import { applyDefaults } from "./defaults.mjs";

test("plan lists migrations and reports checksums", () => {
  const root = seed();
  const plan = planMigrate(root, testConfig());
  assert.deepEqual(plan.files, ["001.sql"]);
  assert.deepEqual(plan.mismatches, []);
});

test("snapshot match and mismatch", () => {
  const root = seed();
  const config = testConfig();
  assert.equal(snapshotCompare(root, config, "CREATE TABLE t(id int);\n").ok, true);
  assert.equal(snapshotCompare(root, config, "other\n").ok, false);
});

test("execute applies through psql", () => {
  const root = seed();
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "psql"), "#!/usr/bin/env bash\nexit 0\n");
  chmodSync(join(bin, "psql"), 0o755);
  const previous = process.env.PATH;
  const previousDb = process.env.RELEASE_DATABASE;
  process.env.PATH = `${bin}:${previous}`;
  process.env.RELEASE_DATABASE = "app";
  try {
    const applied = applyMigrate(root, testConfig());
    assert.equal(applied.ok, true);
    assert.deepEqual(applied.applied, ["001.sql"]);
  } finally {
    process.env.PATH = previous;
    if (previousDb === undefined) delete process.env.RELEASE_DATABASE;
    else process.env.RELEASE_DATABASE = previousDb;
  }
});

function testConfig() {
  return applyDefaults({
    database: {
      migrations_dir: "schema/changes",
      schema_snapshot: "schema/snapshot.sql",
      checksums_file: "schema/changes/checksums.sha256",
    },
  });
}

function seed() {
  const root = mkdtempSync(join(tmpdir(), "rp-mig-"));
  mkdirSync(join(root, "schema/changes"), { recursive: true });
  writeFileSync(join(root, "schema/changes/001.sql"), "SELECT 1;\n");
  writeChecksums(join(root, "schema/changes"), join(root, "schema/changes/checksums.sha256"));
  writeFileSync(join(root, "schema/snapshot.sql"), "CREATE TABLE t(id int);\n");
  return root;
}
