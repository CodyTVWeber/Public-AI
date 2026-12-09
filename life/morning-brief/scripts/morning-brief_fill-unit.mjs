#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { exitUsage as usage } from "../../../shared/exit-usage.mjs";

function main() {
  if (process.argv.length < MIN_ARGS) usage("Usage: morning-brief_fill-unit.mjs SRC DEST CONFIG.json");
  const src = process.argv[2];
  const dest = process.argv[3];
  const cfg = readCfg(process.argv[4]);
  requireFields(cfg);
  writeFileSync(dest, filled(readFileSync(src, "utf8"), cfg));
}

function readCfg(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    process.stderr.write("fill-unit: config is not JSON\n");
    process.exit(1);
  }
}

function requireFields(cfg) {
  const missing = REQUIRED.some((key) => !String(cfg[key] ?? "").trim());
  if (!missing) return;
  process.stderr.write("fill-unit: working_directory, exec_start, and on_calendar are required\n");
  process.exit(1);
}

function filled(text, cfg) {
  const withPre = String(cfg.exec_start_pre ?? "").trim()
    ? replaceToken(text, "{{EXEC_START_PRE}}", cfg.exec_start_pre)
    : dropExecStartPre(text);
  const withDir = replaceToken(withPre, "{{WORKING_DIRECTORY}}", cfg.working_directory);
  const withStart = replaceToken(withDir, "{{EXEC_START}}", cfg.exec_start);
  return replaceToken(withStart, "{{ON_CALENDAR}}", cfg.on_calendar);
}

function replaceToken(text, token, value) {
  return text.split(token).join(value);
}

function dropExecStartPre(text) {
  return text.replace(/^[^\n]*\{\{EXEC_START_PRE\}\}[^\n]*\n?/m, "");
}

const MIN_ARGS = 5;
const REQUIRED = ["working_directory", "exec_start", "on_calendar"];
main();
