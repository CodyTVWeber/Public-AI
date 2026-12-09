#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { exitUsage as usage } from "../../../shared/exit-usage.mjs";

function main() {
  if (process.argv.length < MIN_ARGS) usage("Usage: morning-brief_fill-unit.mjs SRC DEST CONFIG.json");
  const src = process.argv[2];
  const dest = process.argv[3];
  const cfg = JSON.parse(readFileSync(process.argv[4], "utf8"));
  writeFileSync(dest, filled(readFileSync(src, "utf8"), cfg));
}

function filled(text, cfg) {
  const map = {
    "{{WORKING_DIRECTORY}}": cfg.working_directory ?? "",
    "{{EXEC_START}}": cfg.exec_start ?? "",
    "{{EXEC_START_PRE}}": cfg.exec_start_pre ?? "",
    "{{ON_CALENDAR}}": cfg.on_calendar ?? "",
  };
  return Object.entries(map).reduce((out, pair) => out.split(pair[0]).join(pair[1]), text);
}

const MIN_ARGS = 5;
main();
