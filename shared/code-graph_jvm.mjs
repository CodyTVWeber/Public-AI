import { readFileSync } from "node:fs";
import { join } from "node:path";
import { identifiers, stripCStyle, trimSemi } from "./code-graph_text.mjs";

export function parseJvm(source, options) {
  const clean = stripCStyle(source);
  return {
    pkg: readPackage(clean),
    imports: readImports(clean, options),
    names: identifiers(clean),
    decls: options.decls(clean),
  };
}

export function jvmRefs(parsed) {
  const refs = parsed.imports.map((spec) => ({ kind: "import", spec }));
  for (const name of parsed.names) refs.push({ kind: "name", spec: name });
  return refs;
}

export function buildJvmIndex(ctx) {
  const index = emptyIndex();
  for (const rel of ctx.files) {
    if (!isJvmFile(rel)) continue;
    addFile(index, rel, ctx);
  }
  return index;
}

export function resolveJvm(ref, ctx) {
  if (ref.kind === "name") return samePackage(ref.spec, ctx);
  return resolveImport(ref.spec, ctx);
}

export function kotlinDecls(source) {
  return topDecls(source, KOTLIN_DECL);
}

export function javaDecls(source) {
  return topDecls(source, JAVA_DECL);
}

function readPackage(source) {
  const match = source.match(/^\s*package\s+([A-Za-z_][\w.]*)/m);
  return match ? match[1] : "";
}

function readImports(source, options) {
  const specs = [];
  const named = /^\s*import\s+(static\s+)?([A-Za-z_][\w.]*)(?:\s+as\s+[A-Za-z_]\w*)?/gm;
  const wild = /^\s*import\s+(static\s+)?([A-Za-z_][\w.]*)\.\*/gm;
  for (const match of source.matchAll(wild)) {
    if (match[1] && !options.javaStatic) continue;
    specs.push(`${trimSemi(match[2])}.*`);
  }
  for (const match of source.matchAll(named)) {
    if (match[1] && !options.javaStatic) continue;
    const spec = trimSemi(match[2]);
    if (spec.endsWith(".")) continue;
    specs.push(spec);
  }
  return specs;
}

function topDecls(source, pattern) {
  const names = [];
  for (const line of source.split("\n")) {
    if (/^\s/.test(line)) continue;
    const match = line.match(pattern);
    if (match) names.push(match[1]);
  }
  return names;
}

function emptyIndex() {
  return {
    pkgOf: new Map(),
    namesOf: new Map(),
    byPkgName: new Map(),
    byPkg: new Map(),
  };
}

function addFile(index, rel, ctx) {
  const source = readFileSync(join(ctx.repoRoot, rel), "utf8");
  const parsed = parseJvm(source, declOptions(rel));
  index.pkgOf.set(rel, parsed.pkg);
  const names = new Set(parsed.decls);
  if (rel.endsWith(".java")) names.add(stem(rel));
  index.namesOf.set(rel, names);
  pushMap(index.byPkg, parsed.pkg, rel);
  for (const name of names) pushMap(index.byPkgName, keyOf(parsed.pkg, name), rel);
}

function declOptions(rel) {
  if (rel.endsWith(".java")) return { javaStatic: true, decls: javaDecls };
  return { javaStatic: false, decls: kotlinDecls };
}

function resolveImport(spec, ctx) {
  if (spec.endsWith(".*")) return wildcard(spec.slice(0, -2), ctx);
  const parts = spec.split(".");
  for (let cut = parts.length; cut >= 1; cut -= 1) {
    const name = parts[cut - 1];
    const pkg = parts.slice(0, cut - 1).join(".");
    const hits = ctx.index.byPkgName.get(keyOf(pkg, name)) || [];
    if (hits.length) return withoutSelf(hits, ctx.fromRel);
  }
  return [];
}

function wildcard(pkg, ctx) {
  return withoutSelf(ctx.index.byPkg.get(pkg) || [], ctx.fromRel);
}

function samePackage(name, ctx) {
  const pkg = ctx.index.pkgOf.get(ctx.fromRel) || "";
  const declared = ctx.index.namesOf.get(ctx.fromRel);
  if (declared && declared.has(name)) return [];
  const hits = ctx.index.byPkgName.get(keyOf(pkg, name)) || [];
  return withoutSelf(hits, ctx.fromRel);
}

function withoutSelf(files, fromRel) {
  return files.filter((file) => file !== fromRel);
}

function isJvmFile(rel) {
  return rel.endsWith(".kt") || rel.endsWith(".kts") || rel.endsWith(".java");
}

function stem(rel) {
  const base = rel.split("/").pop() || "";
  return base.replace(/\.[^.]+$/, "");
}

function keyOf(pkg, name) {
  return `${pkg}\0${name}`;
}

function pushMap(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

const KOTLIN_DECL =
  /^(?:(?:public|private|internal|protected|expect|actual|data|sealed|annotation|value|open|abstract|inner|enum)\s+)*(?:class|interface|object|typealias|fun|val|var)\s+([A-Za-z_]\w*)/;
const JAVA_DECL =
  /^(?:(?:public|protected|private|abstract|final|static|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\s+([A-Za-z_]\w*)/;
