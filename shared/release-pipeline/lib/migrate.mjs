import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checksumMismatches, migrationFiles } from "./checksums.mjs";
import { dumpSchema, psql, psqlFile } from "./db-client.mjs";

export function planMigrate(root, config) {
  const dir = join(root, config.database.migrations_dir);
  const files = migrationFiles(dir);
  const mismatches = checksumMismatches(dir, join(root, config.database.checksums_file));
  return { files, mismatches };
}

export function applyMigrate(root, config) {
  const plan = planMigrate(root, config);
  if (plan.mismatches.length) return { ok: false, reason: plan.mismatches[0], applied: [] };
  return applyFiles(root, config, plan.files);
}

export function idempotentMigrate(root, config) {
  const first = applyMigrate(root, config);
  if (!first.ok) return first;
  const second = applyMigrate(root, config);
  if (!second.ok) return second;
  return { ok: true, applied: first.applied };
}

export function snapshotCompare(root, config, dumpText) {
  const path = join(root, config.database.schema_snapshot);
  if (!existsSync(path)) return { ok: false, reason: "schema snapshot missing" };
  const expected = readFileSync(path, "utf8");
  if (normalize(expected) === normalize(dumpText)) return { ok: true };
  return { ok: false, reason: "schema snapshot mismatch" };
}

export function liveSnapshot(root, config) {
  const dump = dumpSchema(root);
  if (dump.status !== 0) return { ok: false, reason: (dump.stderr || "dump failed").trim() };
  return snapshotCompare(root, config, dump.stdout);
}

export function readOnlyVerify(root) {
  const ran = psql(root, "SELECT 1");
  if (ran.status !== 0) return { ok: false, reason: (ran.stderr || "verify failed").trim() };
  return { ok: true };
}

function applyFiles(root, config, files) {
  const applied = [];
  for (const name of files) {
    const ran = psqlFile(root, join(root, config.database.migrations_dir, name));
    if (ran.status !== 0) return { ok: false, reason: ran.stderr || name, applied };
    applied.push(name);
  }
  return { ok: true, applied };
}

function normalize(text) {
  return text.replace(/\r/g, "").trim();
}
