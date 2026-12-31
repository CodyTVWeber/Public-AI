import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import {
  findCycles,
  listSourceFiles,
  matchGlob,
  resolveRelative,
} from "./check-import-cycles_graph.mjs";
import { importSpecifiers } from "./check-import-cycles_parse.mjs";
import { markdownLinkTargets } from "./check-stability_links.mjs";

const JS_EXT = ["", ".mjs", ".js", ".cjs"];
const MD_EXT = ["", ".md"];

export function buildStability(repoRoot, config) {
  const files = listSourceFiles(repoRoot, config);
  const fileSet = new Set(files);
  const warnings = [];
  const fileEdges = collectFileEdges({ repoRoot, files, fileSet, config, warnings });
  const rootPrefixes = rootRelPaths(repoRoot, config.roots);
  const membership = mapUnits(files, config, rootPrefixes);
  const unitEdges = collapseUnits(fileEdges, membership);
  const adj = toAdj(unitEdges, membership);
  return {
    files,
    fileEdges,
    membership,
    unitEdges,
    adj,
    cycles: findCycles(adj),
    warnings,
  };
}

export { findCycles, matchGlob };

function collectFileEdges(ctx) {
  const edges = [];
  for (const from of ctx.files) {
    const source = readFileSync(join(ctx.repoRoot, from), "utf8");
    if (isJs(from)) pushImportEdges({ ...ctx, from, source, edges });
    if (ctx.config.links && isMd(from)) pushLinkEdges({ ...ctx, from, source, edges });
  }
  return edges;
}

function pushImportEdges(ctx) {
  for (const spec of importSpecifiers(ctx.source)) {
    const to = resolveRelative({
      repoRoot: ctx.repoRoot,
      fromRel: ctx.from,
      spec,
      fileSet: ctx.fileSet,
      warnings: ctx.warnings,
      extTries: JS_EXT,
    });
    if (to) ctx.edges.push({ from: ctx.from, to, kind: "import" });
  }
}

function pushLinkEdges(ctx) {
  for (const spec of markdownLinkTargets(ctx.source)) {
    const normalized = spec.startsWith("./") || spec.startsWith("../") ? spec : `./${spec}`;
    const to = resolveRelative({
      repoRoot: ctx.repoRoot,
      fromRel: ctx.from,
      spec: normalized,
      fileSet: ctx.fileSet,
      warnings: ctx.warnings,
      extTries: MD_EXT,
    });
    if (to) ctx.edges.push({ from: ctx.from, to, kind: "link" });
  }
}

function mapUnits(files, config, rootPrefixes) {
  const membership = new Map();
  for (const file of files) {
    const unit = unitOf(file, config, rootPrefixes);
    if (unit) membership.set(file, unit);
  }
  return membership;
}

function unitOf(file, config, rootPrefixes) {
  if (config.unit === "file") return file;
  if (config.unit === "folder") return folderUnit(file, config.depth, rootPrefixes);
  return groupUnit(file, config.groups);
}

function folderUnit(file, depth, rootPrefixes) {
  if (rootPrefixes.length === 1 && rootPrefixes[0] !== ".") {
    return folderUnderRoot({ file, depth, root: rootPrefixes[0], rootPrefixes });
  }
  const parts = dirParts(file);
  if (!parts.length) return ".";
  return parts.slice(0, depth).join("/");
}

function folderUnderRoot(job) {
  const rel = stripRootPrefix(job.file, job.rootPrefixes);
  const parts = dirParts(rel);
  if (!parts.length) return job.root;
  return `${job.root}/${parts.slice(0, job.depth).join("/")}`;
}

function dirParts(path) {
  const dir = dirname(path);
  if (dir === ".") return [];
  return dir.split("/").filter(Boolean);
}

function rootRelPaths(repoRoot, roots) {
  return roots
    .map((root) => slash(relative(repoRoot, resolve(repoRoot, root))) || ".")
    .sort((a, b) => b.length - a.length);
}

function stripRootPrefix(file, rootPrefixes) {
  for (const root of rootPrefixes) {
    if (root === ".") return file;
    if (file === root) return ".";
    if (file.startsWith(`${root}/`)) return file.slice(root.length + 1);
  }
  return file;
}

function slash(path) {
  return path.split(sep).join("/");
}

function groupUnit(file, groups) {
  const hit = groups.find((group) => group.paths.some((pattern) => matchGlob(file, pattern)));
  return hit ? hit.name : "";
}

function collapseUnits(fileEdges, membership) {
  const edges = [];
  const seen = new Set();
  for (const edge of fileEdges) {
    const from = membership.get(edge.from);
    const to = membership.get(edge.to);
    if (!from || !to || from === to) continue;
    const key = `${from}\0${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ from, to, example: edge });
  }
  return edges;
}

function toAdj(unitEdges, membership) {
  const adj = new Map();
  for (const unit of new Set(membership.values())) adj.set(unit, []);
  for (const edge of unitEdges) {
    if (!adj.has(edge.from)) adj.set(edge.from, []);
    if (!adj.has(edge.to)) adj.set(edge.to, []);
    const list = adj.get(edge.from);
    if (!list.includes(edge.to)) list.push(edge.to);
  }
  return adj;
}

function isJs(file) {
  return /\.(mjs|js|cjs)$/.test(file);
}

function isMd(file) {
  return file.endsWith(".md");
}
