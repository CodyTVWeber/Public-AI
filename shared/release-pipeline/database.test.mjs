import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { writeChecksums } from "./lib/checksums.mjs";

const cli = join(dirname(fileURLToPath(import.meta.url)), "release-pipeline.sh");

test("plan-only migrate touches no database tool", () => {
  const root = seed();
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "psql"), "#!/usr/bin/env bash\necho psql-called >> \"$(dirname \"$0\")/../psql.log\"\nexit 1\n");
  chmodSync(join(bin, "psql"), 0o755);
  const ran = spawnSync("bash", [cli, "db-migrate"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root, PATH: `${bin}:${process.env.PATH}` },
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /plan 001.sql/);
  assert.equal(spawnSync("test", ["-f", join(root, "psql.log")]).status, 1);
});

test("checksum mismatch fails db-checksums", () => {
  const root = seed();
  writeFileSync(join(root, "schema/changes/001.sql"), "SELECT 9;\n");
  const ran = spawnSync("bash", [cli, "db-checksums"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 1);
});

function seed() {
  const root = mkdtempSync(join(tmpdir(), "rp-dbcli-"));
  mkdirSync(join(root, "schema/changes"), { recursive: true });
  writeFileSync(join(root, "release-pipeline.json"), JSON.stringify({
    database: {
      migrations_dir: "schema/changes",
      checksums_file: "schema/changes/checksums.sha256",
      schema_snapshot: "schema/snapshot.sql",
    },
  }));
  writeFileSync(join(root, "schema/changes/001.sql"), "SELECT 1;\n");
  writeChecksums(join(root, "schema/changes"), join(root, "schema/changes/checksums.sha256"));
  return root;
}
