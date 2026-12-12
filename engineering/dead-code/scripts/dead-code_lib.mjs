import fs from "node:fs";
import path from "node:path";

const SKIP = new Set([".git", "node_modules", "dist", "coverage", ".public-ai"]);
const TEST_RE = /(?:^|\/)(?:tests?|spec|__tests__|e2e)\/|\.(?:test|spec)\.|_test\.|_spec\.|(?:^|\/)test_|tests?\.[a-z]+$/i;
const JS_EXT = new Set(["js", "mjs", "cjs", "ts", "tsx"]);
const CODE_EXT = new Set(["js", "mjs", "cjs", "ts", "tsx", "sh"]);
const PLACEHOLDER_RE = /[<{$*]|YYYY/;
const EXTERNAL_RE = /^(https?:|mailto:)/i;
const IMPORT_SUFFIX = ["", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".json", "/index.js", "/index.mjs", "/index.cjs"];

export function isTestPath(rel) {
  return TEST_RE.test(rel.replaceAll("\\", "/"));
}

export function isJs(rel) {
  return JS_EXT.has(extOf(rel));
}

export function isCode(rel) {
  return CODE_EXT.has(extOf(rel));
}

export function extOf(rel) {
  const dot = rel.lastIndexOf(".");
  return dot < 0 ? "" : rel.slice(dot + 1).toLowerCase();
}

export function readText(root, rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

export function emit(hit) {
  const loc = hit.line ? `${hit.file}:${hit.line}` : hit.file;
  console.error(`dead-code: ${hit.group}: ${loc}: ${hit.message}`);
}

export function walkFiles(root) {
  return walkRel(root, "");
}

export function existsTarget(fromFile, target) {
  const filePart = target.split("#")[0];
  if (!filePart) return true;
  if (EXTERNAL_RE.test(filePart) || PLACEHOLDER_RE.test(filePart)) return true;
  return fs.existsSync(path.resolve(path.dirname(fromFile), filePart));
}

export function resolveImport(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  return IMPORT_SUFFIX.some((end) => fs.existsSync(base + end));
}

export function pkgName(spec) {
  if (!spec || spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("node:")) return "";
  if (spec.startsWith("@")) return spec.split("/").slice(0, 2).join("/");
  return spec.split("/")[0];
}

export function wordHit(text, name) {
  const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  return re.test(text);
}

export function readJson(file) {
  if (!fs.existsSync(file)) return null;
  return parseJson(file);
}

function walkRel(root, rel) {
  const out = [];
  for (const ent of dirents(rel ? path.join(root, rel) : root)) {
    if (SKIP.has(ent.name)) continue;
    const child = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...walkRel(root, child));
    else if (ent.isFile()) out.push(child);
  }
  return out;
}

function dirents(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function parseJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}
