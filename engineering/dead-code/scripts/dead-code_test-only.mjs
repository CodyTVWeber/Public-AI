import path from "node:path";
import { emit, isJs, isTestPath, readJson, readText, walkFiles, wordHit } from "./dead-code_lib.mjs";

const EXPORT_RE = /^export\s+(?:async\s+)?(?:function|const|let|class|var)\s+(\w+)/gm;
const TAG = "DEAD (prod-unreachable)";
const FIX = "Migrate into the test system as a helper or fixture.";

export function scanTestOnly(root) {
  const files = walkFiles(root);
  const bins = binPaths(root);
  const texts = new Map(files.map((rel) => [rel, readText(root, rel)]));
  let bad = 0;
  for (const rel of files) {
    if (!isJs(rel) || isTestPath(rel) || bins.has(rel)) continue;
    bad |= flagExports(rel, texts);
  }
  return bad;
}

function flagExports(rel, texts) {
  const text = texts.get(rel);
  EXPORT_RE.lastIndex = 0;
  let bad = 0;
  let match = EXPORT_RE.exec(text);
  while (match) {
    const name = match[1];
    if (name !== "default" && isTestOnlyName(name, { defFile: rel, texts })) {
      bad |= emitTestOnly({ rel, text, match });
    }
    match = EXPORT_RE.exec(text);
  }
  return bad;
}

function emitTestOnly(hit) {
  emit({
    group: "test-only-prod",
    file: hit.rel,
    line: hit.text.slice(0, hit.match.index).split(/\r?\n/).length,
    message: `${TAG}: export ${hit.match[1]} referenced only by tests. ${FIX}`,
  });
  return 1;
}

function isTestOnlyName(name, ctx) {
  let testHit = false;
  for (const [rel, text] of ctx.texts) {
    if (rel === ctx.defFile) continue;
    if (!wordHit(text, name)) continue;
    if (!isTestPath(rel)) return false;
    testHit = true;
  }
  return testHit;
}

function binPaths(root) {
  const out = new Set();
  const pkg = readJson(path.join(root, "package.json"));
  if (!pkg) return out;
  addBin(out, pkg.bin);
  return out;
}

function addBin(out, bin) {
  if (typeof bin === "string") out.add(bin.replace(/^\.\//, ""));
  if (!bin || typeof bin !== "object") return;
  for (const value of Object.values(bin)) out.add(String(value).replace(/^\.\//, ""));
}
