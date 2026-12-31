import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { runBash } from "./run-bash.mjs";

export function runSuites(root, suites) {
  const results = {};
  for (const [name, suite] of Object.entries(suites || {})) {
    results[name] = runOne(root, suite);
    if (results[name].status === "fail") return { ok: false, results };
  }
  return { ok: true, results };
}

function runOne(root, suite) {
  if (suite.run) return fromCommand(root, suite);
  return fromDir(root, suite);
}

function fromCommand(root, suite) {
  const ran = runBash(root, suite.run);
  if (ran.status === 0) return { status: "pass" };
  return { status: suite.required === false ? "fail" : "fail" };
}

function fromDir(root, suite) {
  const files = listTests(root, suite.dir);
  if (files.length === 0) return emptySuite(suite);
  for (const file of files) {
    const ran = runBash(root, `bash ${JSON.stringify(file)}`);
    if (ran.status !== 0) return { status: "fail" };
  }
  return { status: "pass" };
}

function emptySuite(suite) {
  if (suite.required === false) return { status: "SKIP" };
  return { status: "fail", reason: "empty required suite" };
}

function listTests(root, dir) {
  if (!dir) return [];
  const path = join(root, dir);
  if (!existsSync(path)) return [];
  return readdirSync(path).filter((name) => name.endsWith(".sh")).map((name) => join(dir, name));
}
