import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { stripCStyle } from "./code-graph_text.mjs";

export const pythonAdapter = {
  id: "python",
  extensions: [".py"],
  parse: parsePython,
  resolve: resolvePython,
};

export function buildPythonIndex(ctx) {
  const byMod = new Map();
  for (const rel of ctx.files) {
    if (!rel.endsWith(".py")) continue;
    for (const key of moduleKeys(rel)) pushMap(byMod, key, rel);
  }
  return { byMod };
}

function parsePython(source) {
  const refs = [];
  const clean = stripPython(source);
  for (const line of clean.split("\n")) pushLine(line.trim(), refs);
  return refs;
}

function pushLine(line, refs) {
  if (line.startsWith("from ")) {
    pushFrom(line, refs);
    return;
  }
  if (!line.startsWith("import ")) return;
  for (const part of line.slice(IMPORT_LEN).split(",")) {
    const spec = part.trim().split(/\s+as\s+/)[0];
    if (spec) refs.push({ kind: "import", spec, level: 0 });
  }
}

function pushFrom(line, refs) {
  const match = line.match(/^from\s+(\.*)([A-Za-z_][\w.]*)?\s+import\s+(.+)$/);
  if (!match) return;
  const level = match[1].length;
  const mod = match[2] || "";
  refs.push({ kind: "import", spec: mod, level });
  if (match[3].trim() === "*") return;
  for (const part of match[3].split(",")) {
    const name = part.trim().split(/\s+as\s+/)[0];
    if (!name || name === "*") continue;
    refs.push({ kind: "import", spec: joinMod(mod, name), level });
  }
}

function resolvePython(ref, ctx) {
  const keys = ref.level ? relativeKeys(ref, ctx.fromRel) : [ref.spec];
  const hits = [];
  for (const key of keys) {
    if (!key) continue;
    for (const file of lookup(ctx.index.byMod, key)) {
      if (file !== ctx.fromRel) hits.push(file);
    }
  }
  return [...new Set(hits)];
}

function relativeKeys(ref, fromRel) {
  const base = packageOf(fromRel, ref.level);
  const spec = ref.spec ? joinMod(base, ref.spec) : base;
  return spec ? [spec] : [];
}

function packageOf(fromRel, level) {
  let dir = dirname(fromRel);
  for (let step = 1; step < level; step += 1) dir = dirname(dir);
  if (dir === ".") return "";
  return dir.split("/").filter(Boolean).join(".");
}

function lookup(byMod, key) {
  if (byMod.has(key)) return byMod.get(key);
  const hits = [];
  for (const [mod, files] of byMod) {
    if (mod.endsWith(`.${key}`)) hits.push(...files);
  }
  return hits;
}

function moduleKeys(rel) {
  const noExt = rel.replace(/\.py$/, "");
  const parts = noExt.split("/");
  if (parts.at(-1) === "__init__") parts.pop();
  const keys = [];
  for (let start = 0; start < parts.length; start += 1) {
    keys.push(parts.slice(start).join("."));
  }
  return keys.filter(Boolean);
}

function joinMod(left, right) {
  if (!left) return right;
  if (!right) return left;
  return `${left}.${right}`;
}

function stripPython(source) {
  return stripCStyle(source.replace(/#.*$/gm, ""));
}

function pushMap(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

const IMPORT_LEN = 7;
