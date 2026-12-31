import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { loadConfig } from "./lib/load-config.mjs";
import { checksumMismatches, writeChecksums } from "./lib/checksums.mjs";
import {
  applyMigrate,
  idempotentMigrate,
  liveSnapshot,
  planMigrate,
  readOnlyVerify,
  snapshotCompare,
} from "./lib/migrate.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  if (command === "db-checksums") return checksumsMain(root, config, args);
  if (command === "db-migrate") return migrateMain(root, config, args);
  if (command === "db-checks") return checksMain(root, config);
  if (command === "verify-structure") return verifyMain(root, config);
  process.stderr.write("unknown database command\n");
  return 2;
}

function checksumsMain(root, config, args) {
  const dir = join(root, config.database.migrations_dir);
  const file = join(root, config.database.checksums_file);
  if (args[0] === "--write") {
    writeChecksums(dir, file);
    process.stdout.write("checksums written\n");
    return 0;
  }
  const mismatches = checksumMismatches(dir, file);
  if (mismatches.length) {
    process.stderr.write(`${mismatches[0]}\n`);
    return 1;
  }
  process.stdout.write("checksums match\n");
  return 0;
}

function migrateMain(root, config, args) {
  const plan = planMigrate(root, config);
  process.stdout.write(`plan ${plan.files.join(" ")}\n`);
  if (!args.includes("--execute")) return plan.mismatches.length ? 1 : 0;
  const applied = applyMigrate(root, config);
  if (!applied.ok) {
    process.stderr.write(`${applied.reason}\n`);
    return 1;
  }
  process.stdout.write(`applied ${applied.applied.join(" ")}\n`);
  return 0;
}

function checksMain(root, config) {
  const file = join(root, config.database.checksums_file);
  const dir = join(root, config.database.migrations_dir);
  const mismatches = checksumMismatches(dir, file);
  if (mismatches.length) {
    process.stderr.write(`${mismatches[0]}\n`);
    return 1;
  }
  if (!process.env.RELEASE_DATABASE) {
    process.stdout.write("checksums match\n");
    return 0;
  }
  const idem = idempotentMigrate(root, config);
  if (!idem.ok) {
    process.stderr.write(`${idem.reason}\n`);
    return 1;
  }
  const snap = liveSnapshot(root, config);
  if (!snap.ok) {
    process.stderr.write(`${snap.reason}\n`);
    return 1;
  }
  process.stdout.write("db-checks ok\n");
  return 0;
}

function verifyMain(root, config) {
  const verified = readOnlyVerify(root);
  if (!verified.ok) {
    process.stderr.write(`${verified.reason}\n`);
    return 1;
  }
  if (process.env.RELEASE_SCHEMA_DUMP) {
    const snap = snapshotCompare(root, config, process.env.RELEASE_SCHEMA_DUMP);
    if (!snap.ok) {
      process.stderr.write(`${snap.reason}\n`);
      return 1;
    }
  }
  process.stdout.write("structure ok\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
