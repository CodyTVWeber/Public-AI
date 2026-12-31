import { runArgv } from "./run-bash.mjs";

export function psql(root, sql) {
  const db = process.env.RELEASE_DATABASE || "";
  if (!db) return { status: 1, stdout: "", stderr: "RELEASE_DATABASE is unset" };
  return runArgv(root, [psqlBin(), "-d", db, "-v", "ON_ERROR_STOP=1", "-c", sql]);
}

function psqlBin() {
  return process.env.RELEASE_PSQL || "psql";
}

export function psqlFile(root, file) {
  const db = process.env.RELEASE_DATABASE || "";
  if (!db) return { status: 1, stdout: "", stderr: "RELEASE_DATABASE is unset" };
  return runArgv(root, ["psql", "-d", db, "-v", "ON_ERROR_STOP=1", "-f", file]);
}

export function dumpSchema(root) {
  const db = process.env.RELEASE_DATABASE || "";
  if (!db) return { status: 1, stdout: "", stderr: "RELEASE_DATABASE is unset" };
  return runArgv(root, ["pg_dump", "-d", db, "--schema-only", "--no-owner"]);
}
