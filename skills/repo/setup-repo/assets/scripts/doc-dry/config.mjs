import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { CONFIG_NAME, DOC_EXT, UsageError, gitRoot, positiveInt } from "./common.mjs";
import { normalizeWords } from "./text.mjs";

const DEFAULT_K = 12;

export const DEFAULT_IGNORE = /(^|\/)(CHANGELOG[^/]*|LICENSE[^/]*|node_modules|dist|coverage|generated|__generated__|vendor|\.next|\.git|\.public-ai)(\/|$)/i;

export function loadConfig(start, options) {
  const dir = resolve(start);
  const file = findConfig(dir, options.config);
  const raw = file ? readConfig(file) : {};
  return {
    owners: Object.entries(raw.owners ?? {}).map(([label, glob]) => ({ name: normalizeWords(label), label, glob, re: globToRegex(glob) })),
    ignore: (raw.ignore ?? []).map(globToRegex),
    k: options.k ?? (raw.k === undefined ? DEFAULT_K : positiveInt(raw.k)),
    root: file ? dirname(file) : (gitRoot(dir) ?? dir),
  };
}

export function keepDoc(abs, config) {
  if (!DOC_EXT.test(abs)) return false;
  const rel = relative(config.root, abs).split(sep).join("/");
  return !DEFAULT_IGNORE.test(rel) && !config.ignore.some((re) => re.test(rel));
}

function findConfig(dir, explicit) {
  if (explicit) return resolve(explicit);
  return searchUp(dir, gitRoot(dir));
}

function searchUp(dir, top) {
  const candidate = join(dir, CONFIG_NAME);
  if (existsSync(candidate)) return candidate;
  const parent = dirname(dir);
  if (dir === top || parent === dir) return null;
  return searchUp(parent, top);
}

function readConfig(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new UsageError(`bad config ${file}: ${error.message}`);
  }
}

function globToRegex(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const rest = glob.slice(i);
    if (rest.startsWith("**/")) {
      re += "(?:.*/)?";
      i += 2;
    } else if (rest.startsWith("**")) {
      re += ".*";
      i += 1;
    } else re += globChar(glob[i]);
  }
  return new RegExp(`^${re}$`);
}

function globChar(c) {
  if (c === "*") return "[^/]*";
  if (c === "?") return "[^/]";
  return c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}
