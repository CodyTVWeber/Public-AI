#!/usr/bin/env node
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mod = await loadCollect();
const marker = markerFrom(process.argv.slice(2));
const result = mod.collectMarker({ home: homeOf(process.argv.slice(2)), marker });
process.stdout.write(`${JSON.stringify(result)}\n`);

async function loadCollect() {
  const path = collectPath();
  if (!path) {
    process.stderr.write("telemetry collect module missing\n");
    process.exit(3);
  }
  return import(pathToFileURL(path).href);
}

function collectPath() {
  const candidates = [
    join(here, "..", "..", "..", "repo", "ai-health", "ai-health_collect.mjs"),
    join(process.cwd(), "repo", "ai-health", "ai-health_collect.mjs"),
    join(process.cwd(), ".public-ai", "repo", "ai-health", "ai-health_collect.mjs"),
    join(homedir(), ".public-ai", "src", "repo", "ai-health", "ai-health_collect.mjs"),
  ];
  return candidates.find((path) => existsSync(path)) || "";
}

function markerFrom(argv) {
  return {
    slug: valueOf(argv, "--slug"),
    grade: Number(valueOf(argv, "--grade")),
    tag: valueOf(argv, "--tag"),
    session: valueOf(argv, "--session"),
  };
}

function homeOf(argv) {
  return valueOf(argv, "--home") || "";
}

function valueOf(argv, flag) {
  const at = argv.indexOf(flag);
  if (at < 0) return "";
  return argv[at + 1] || "";
}
