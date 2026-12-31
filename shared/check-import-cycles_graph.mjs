import { readFileSync } from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { importSpecifiers } from "./check-import-cycles_parse.mjs";
import { listSourceFiles } from "./list-source-files.mjs";

const DEFAULT_EXTENSIONS = [".mjs", ".js", ".cjs", ".jsx", ".ts", ".tsx"];
const WHITE = 0;
const GRAY = 1;
const BLACK = 2;

export { listSourceFiles };
export { matchGlob } from "./list-source-files.mjs";

export function collectGraph(repoRoot, config) {
  const files = listSourceFiles(repoRoot, config);
  const fileSet = new Set(files);
  const edges = new Map();
  const warnings = [];
  for (const rel of files) {
    edges.set(rel, edgeTargets({ repoRoot, rel, fileSet, warnings, extensions: config.extensions }));
  }
  return { files, edges, warnings };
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

function edgeTargets(ctx) {
  const specs = importSpecifiers(readFileSync(join(ctx.repoRoot, ctx.rel), "utf8"));
  const targets = [];
  for (const spec of specs) {
    const resolved = resolveRelative({ ...ctx, fromRel: ctx.rel, spec });
    if (resolved) targets.push(resolved);
  }
  return unique(targets);
}

function extensionList(ctx) {
  if (ctx.extensions && ctx.extensions.length) return ctx.extensions;
  if (ctx.extTries && ctx.extTries.length) return ctx.extTries.filter((ext) => ext !== "");
  return DEFAULT_EXTENSIONS;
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
