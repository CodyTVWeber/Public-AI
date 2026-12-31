import { readFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { listSourceFiles } from "./list-source-files.mjs";
import { csharpAdapter, buildCsharpIndex } from "./code-graph_csharp.mjs";
import { javaAdapter } from "./code-graph_java.mjs";
import { jsAdapter } from "./code-graph_js.mjs";
import { buildJvmIndex } from "./code-graph_jvm.mjs";
import { kotlinAdapter } from "./code-graph_kotlin.mjs";
import { pythonAdapter, buildPythonIndex } from "./code-graph_python.mjs";

export { listSourceFiles };
export { matchGlob } from "./list-source-files.mjs";

export function collectGraph(repoRoot, config) {
  const files = listSourceFiles(repoRoot, config);
  const fileSet = new Set(files);
  const adapters = activeAdapters(config);
  const indexes = buildIndexes({ repoRoot, files, adapters });
  const warnings = [];
  const edges = new Map();
  for (const rel of files) {
    edges.set(rel, fileTargets({ repoRoot, rel, fileSet, files, config, adapters, indexes, warnings }));
  }
  return { files, edges, warnings };
}

export function collectFileEdges(repoRoot, config) {
  const graph = collectGraph(repoRoot, config);
  const edges = [];
  for (const [from, targets] of graph.edges) {
    for (const to of targets) edges.push({ from, to, kind: "import" });
  }
  return { files: graph.files, edges, warnings: graph.warnings };
}

export function findCycles(edges) {
  const color = new Map();
  for (const node of edges.keys()) color.set(node, WHITE);
  const found = [];
  const seen = new Set();
  for (const node of edges.keys()) {
    if (color.get(node) !== WHITE) continue;
    walk({ node, edges, color, stack: [], found, seen });
  }
  return found;
}

export function resolveRelative(ctx) {
  if (!ctx.spec.startsWith("./") && !ctx.spec.startsWith("../")) return "";
  const base = resolve(dirname(join(ctx.repoRoot, ctx.fromRel)), ctx.spec);
  const hit = tryResolve({
    repoRoot: ctx.repoRoot,
    base,
    fileSet: ctx.fileSet,
    extensions: extensionList(ctx),
  });
  if (hit) return hit;
  if (ctx.warnings) ctx.warnings.push(`unresolved: ${ctx.fromRel} -> ${ctx.spec}`);
  return "";
}

export function languageIds() {
  return ADAPTERS.map((adapter) => adapter.id);
}

export function extensionsOf(languages) {
  const wanted = new Set(languages);
  const out = [];
  for (const adapter of ADAPTERS) {
    if (!wanted.has(adapter.id)) continue;
    out.push(...adapter.extensions);
  }
  return out;
}

export function adapterFor(file, adapters) {
  return adapters.find((adapter) => adapter.extensions.some((ext) => file.endsWith(ext))) || null;
}

export const ADAPTERS = [jsAdapter, kotlinAdapter, javaAdapter, pythonAdapter, csharpAdapter];

function activeAdapters(config) {
  const languages = config.languages && config.languages.length ? config.languages : languageIds();
  const wanted = new Set(languages);
  return ADAPTERS.filter((adapter) => wanted.has(adapter.id));
}

function buildIndexes(ctx) {
  const ids = new Set(ctx.adapters.map((adapter) => adapter.id));
  const indexes = {};
  if (ids.has("kotlin") || ids.has("java")) indexes.jvm = buildJvmIndex(ctx);
  if (ids.has("python")) indexes.python = buildPythonIndex(ctx);
  if (ids.has("csharp")) indexes.csharp = buildCsharpIndex(ctx);
  return indexes;
}

function fileTargets(ctx) {
  const adapter = adapterFor(ctx.rel, ctx.adapters);
  if (!adapter) return [];
  const source = readFileSync(join(ctx.repoRoot, ctx.rel), "utf8");
  const refs = adapter.parse(source);
  const resolveCtx = {
    repoRoot: ctx.repoRoot,
    fromRel: ctx.rel,
    fileSet: ctx.fileSet,
    files: ctx.files,
    warnings: ctx.warnings,
    extensions: ctx.config.extensions,
    resolveRelative,
    index: indexFor(adapter.id, ctx.indexes),
  };
  const targets = [];
  for (const ref of refs) {
    for (const hit of adapter.resolve(ref, resolveCtx)) {
      if (hit && hit !== ctx.rel) targets.push(hit);
    }
  }
  return unique(targets);
}

function indexFor(id, indexes) {
  if (id === "kotlin" || id === "java") return indexes.jvm;
  return indexes[id];
}

function extensionList(ctx) {
  if (ctx.extensions && ctx.extensions.length) return ctx.extensions;
  if (ctx.extTries && ctx.extTries.length) return ctx.extTries.filter((ext) => ext !== "");
  return jsAdapter.extensions;
}

function tryResolve(ctx) {
  const exact = toRel(ctx.repoRoot, ctx.base);
  if (exact && ctx.fileSet.has(exact)) return exact;
  for (const ext of ctx.extensions) {
    const rel = toRel(ctx.repoRoot, ctx.base + ext);
    if (rel && ctx.fileSet.has(rel)) return rel;
  }
  for (const ext of ctx.extensions) {
    const rel = toRel(ctx.repoRoot, join(ctx.base, `index${ext}`));
    if (rel && ctx.fileSet.has(rel)) return rel;
  }
  return "";
}

function toRel(repoRoot, abs) {
  const rel = slash(relative(repoRoot, normalize(abs)));
  if (!rel || rel.startsWith("..")) return "";
  return rel;
}

function walk(ctx) {
  ctx.color.set(ctx.node, GRAY);
  ctx.stack.push(ctx.node);
  for (const next of ctx.edges.get(ctx.node) || []) {
    if (!ctx.color.has(next)) continue;
    if (ctx.color.get(next) === GRAY) {
      pushCycle({ stack: ctx.stack, next, found: ctx.found, seen: ctx.seen });
      continue;
    }
    if (ctx.color.get(next) === WHITE) walk({ ...ctx, node: next });
  }
  ctx.stack.pop();
  ctx.color.set(ctx.node, BLACK);
}

function pushCycle(ctx) {
  const start = ctx.stack.indexOf(ctx.next);
  if (start < 0) return;
  const cycle = normalizeCycle(ctx.stack.slice(start).concat(ctx.next));
  const key = cycle.join("\0");
  if (ctx.seen.has(key)) return;
  ctx.seen.add(key);
  ctx.found.push(cycle);
}

function normalizeCycle(cycle) {
  const open = cycle.slice(0, -1);
  let best = 0;
  for (let index = 1; index < open.length; index += 1) {
    if (open[index] < open[best]) best = index;
  }
  const rotated = open.slice(best).concat(open.slice(0, best));
  return rotated.concat(rotated[0]);
}

function slash(path) {
  return path.split(sep).join("/");
}

function unique(items) {
  return [...new Set(items)];
}

const WHITE = 0;
const GRAY = 1;
const BLACK = 2;
