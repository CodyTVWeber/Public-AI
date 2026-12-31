import { readFileSync } from "node:fs";
import { gitRoot } from "../../../../shared/git-root.mjs";
import { parseJson } from "../../../../shared/parse-json.mjs";

export function parseArgs(argv) {
  const opts = readFlags(argv, { root: gitRoot() || process.cwd() });
  if (opts.hotspotsFile) return { ...opts, hotspots: loadHotspots(opts.hotspotsFile) };
  return opts;
}

function readFlags(argv, seed) {
  let opts = { ...seed };
  for (let i = 0; i < argv.length; i++) {
    const step = nextFlag(argv, i);
    if (!step) return { ...opts, bad: true };
    opts = { ...opts, ...step.fields };
    i = step.index;
  }
  return opts;
}

function nextFlag(argv, i) {
  const arg = argv[i];
  if (arg === "-h" || arg === "--help") return { index: i, fields: { help: true } };
  if (!argv[i + 1]) return null;
  if (arg === "--config") return { index: i + 1, fields: { config: argv[i + 1] } };
  if (arg === "--input") return { index: i + 1, fields: { input: argv[i + 1] } };
  if (arg === "--root") return { index: i + 1, fields: { root: argv[i + 1] } };
  if (arg === "--cursor") return { index: i + 1, fields: { cursor: argv[i + 1] } };
  if (arg === "--now") return { index: i + 1, fields: { now: argv[i + 1] } };
  if (arg === "--hotspots") return { index: i + 1, fields: { hotspotsFile: argv[i + 1] } };
  return null;
}

function loadHotspots(path) {
  const row = parseJson(readFileSync(path, "utf8"));
  if (!row) return [];
  if (Array.isArray(row)) return row.map(String);
  if (Array.isArray(row.folders)) return folderPaths(row.folders);
  return [];
}

function folderPaths(folders) {
  return folders.map((item) => (typeof item === "string" ? item : item && item.path)).filter(Boolean);
}
