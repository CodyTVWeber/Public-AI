import { readFileSync } from "node:fs";
import { join } from "node:path";
import { identifiers, stripCStyle, trimSemi } from "./code-graph_text.mjs";

export const csharpAdapter = {
  id: "csharp",
  extensions: [".cs"],
  parse: parseCsharp,
  resolve: resolveCsharp,
};

export function buildCsharpIndex(ctx) {
  const index = { nsOf: new Map(), namesOf: new Map(), byNs: new Map(), byNsName: new Map() };
  for (const rel of ctx.files) {
    if (!rel.endsWith(".cs")) continue;
    addFile(index, rel, ctx.repoRoot);
  }
  return index;
}

function parseCsharp(source) {
  const clean = stripCStyle(source);
  const refs = readUsings(clean).map((spec) => ({ kind: "import", spec }));
  for (const name of identifiers(clean)) refs.push({ kind: "name", spec: name });
  return refs;
}

function resolveCsharp(ref, ctx) {
  if (ref.kind === "name") return sameNamespace(ref.spec, ctx);
  return resolveUsing(ref.spec, ctx);
}

function readUsings(source) {
  const specs = [];
  const re = /^\s*(?:global\s+)?using\s+(?:static\s+)?(?:[A-Za-z_]\w*\s*=\s*)?([A-Za-z_][\w.]*)\s*;/gm;
  for (const match of source.matchAll(re)) specs.push(trimSemi(match[1]));
  return specs;
}

function addFile(index, rel, repoRoot) {
  const source = stripCStyle(readFileSync(join(repoRoot, rel), "utf8"));
  const namespaces = readNamespaces(source);
  const names = csharpDecls(source);
  index.nsOf.set(rel, namespaces);
  index.namesOf.set(rel, new Set(names));
  for (const ns of namespaces) {
    pushMap(index.byNs, ns, rel);
    for (const name of names) pushMap(index.byNsName, keyOf(ns, name), rel);
  }
}

function readNamespaces(source) {
  const found = [];
  const re = /^\s*namespace\s+([A-Za-z_][\w.]*)/gm;
  for (const match of source.matchAll(re)) found.push(match[1]);
  return found.length ? found : [""];
}

function csharpDecls(source) {
  const names = [];
  const re =
    /^\s*(?:(?:public|private|internal|protected|abstract|sealed|static|partial|readonly|ref)\s+)*(?:class|interface|struct|enum|record)\s+([A-Za-z_]\w*)/gm;
  for (const match of source.matchAll(re)) names.push(match[1]);
  return names;
}

function resolveUsing(spec, ctx) {
  const direct = ctx.index.byNs.get(spec) || [];
  if (direct.length) return withoutSelf(direct, ctx.fromRel);
  const parts = spec.split(".");
  const name = parts.at(-1);
  const ns = parts.slice(0, -1).join(".");
  return withoutSelf(ctx.index.byNsName.get(keyOf(ns, name)) || [], ctx.fromRel);
}

function sameNamespace(name, ctx) {
  const namespaces = ctx.index.nsOf.get(ctx.fromRel) || [""];
  const declared = ctx.index.namesOf.get(ctx.fromRel);
  if (declared && declared.has(name)) return [];
  const hits = [];
  for (const ns of namespaces) {
    hits.push(...(ctx.index.byNsName.get(keyOf(ns, name)) || []));
  }
  return withoutSelf([...new Set(hits)], ctx.fromRel);
}

function withoutSelf(files, fromRel) {
  return files.filter((file) => file !== fromRel);
}

function keyOf(ns, name) {
  return `${ns}\0${name}`;
}

function pushMap(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}
