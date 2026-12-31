import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { markdownLinkTargets } from "./check-architecture_links.mjs";
import {
  findCycles,
  listSourceFiles,
  matchGlob,
  resolveRelative,
} from "./check-import-cycles_graph.mjs";
import { importSpecifiers } from "./check-import-cycles_parse.mjs";

const JS_EXT = ["", ".mjs", ".js", ".cjs"];
const MD_EXT = ["", ".md"];
const LOOSE_LAYER = 0;
const LOOSE_KIND = "part";

export function buildArchitecture(repoRoot, config) {
  const files = listSourceFiles(repoRoot, config);
  const fileSet = new Set(files);
  const warnings = [];
  const fileEdges = collectFileEdges({ repoRoot, files, fileSet, config, warnings });
  const membership = mapFiles(files, config.groups);
  const groupMeta = metaByName(config.groups, membership);
  const groupEdges = collapseGroups(fileEdges, membership);
  return { files, fileEdges, membership, groupMeta, groupEdges, warnings };
}

export function groupCycles(groupEdges, fileEdges, membership) {
  const cycles = findCycles(toAdj(groupEdges));
  return cycles.map((cycle) => ({
    groups: cycle,
    hops: exampleHops(cycle, fileEdges, membership),
  }));
}

export { matchGlob, LOOSE_LAYER, LOOSE_KIND };

function collectFileEdges(ctx) {
  const edges = [];
  for (const from of ctx.files) {
    const source = readFileSync(join(ctx.repoRoot, from), "utf8");
    if (ctx.config.edges.import && isJs(from)) {
      pushImportEdges({ ...ctx, from, source, edges });
    }
    if (ctx.config.edges.link && isMd(from)) {
      pushLinkEdges({ ...ctx, from, source, edges });
    }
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

function mapFiles(files, groups) {
  const membership = new Map();
  for (const file of files) {
    const hit = groups.find((group) => group.paths.some((pattern) => matchGlob(file, pattern)));
    if (hit) membership.set(file, hit.name);
    else membership.set(file, `loose:${dirname(file)}`);
  }
  return membership;
}

function metaByName(groups, membership) {
  const meta = new Map();
  for (const group of groups) {
    meta.set(group.name, { name: group.name, layer: group.layer, kind: group.kind, loose: false });
  }
  for (const name of membership.values()) {
    if (meta.has(name)) continue;
    meta.set(name, { name, layer: LOOSE_LAYER, kind: LOOSE_KIND, loose: true });
  }
  return meta;
}

function collapseGroups(fileEdges, membership) {
  const edges = [];
  const seen = new Set();
  for (const edge of fileEdges) {
    const fromGroup = membership.get(edge.from);
    const toGroup = membership.get(edge.to);
    if (!fromGroup || !toGroup || fromGroup === toGroup) continue;
    const key = `${fromGroup}\0${toGroup}\0${edge.from}\0${edge.to}\0${edge.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      from: fromGroup,
      to: toGroup,
      fromFile: edge.from,
      toFile: edge.to,
      kind: edge.kind,
    });
  }
  return edges;
}

function toAdj(groupEdges) {
  const adj = new Map();
  for (const edge of groupEdges) {
    if (!adj.has(edge.from)) adj.set(edge.from, []);
    if (!adj.has(edge.to)) adj.set(edge.to, []);
    const list = adj.get(edge.from);
    if (!list.includes(edge.to)) list.push(edge.to);
  }
  return adj;
}

function exampleHops(cycle, fileEdges, membership) {
  const hops = [];
  for (let index = 0; index < cycle.length - 1; index += 1) {
    const fromGroup = cycle[index];
    const toGroup = cycle[index + 1];
    const hit = fileEdges.find(
      (edge) => membership.get(edge.from) === fromGroup && membership.get(edge.to) === toGroup,
    );
    hops.push(hit || { from: fromGroup, to: toGroup, kind: "import" });
  }
  return hops;
}

function isJs(file) {
  return /\.(mjs|js|cjs)$/.test(file);
}

function isMd(file) {
  return file.endsWith(".md");
}
