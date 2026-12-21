import { gitFiles, isLink, absOf, readText, parentDir, exists, resolveLink, relOf } from "./ai-health_fs.mjs";
import { SKILL_FILE } from "./ai-health_const.mjs";

export function buildGraph(root) {
  const files = aiFiles(root);
  const known = new Set(files);
  const inbound = new Map(files.map((rel) => [rel, 0]));
  const edges = [];
  for (const rel of files) addEdges({ root, rel, known, inbound, edges });
  addSymlinkEdges(root, inbound, edges);
  return { files, inbound: Object.fromEntries(inbound), edges };
}

export function aiFiles(root) {
  return gitFiles(root).filter(isAiFile);
}

function isAiFile(rel) {
  if (rel.startsWith("docs/plans/")) return false;
  if (rel.includes("/setup-repo/assets/")) return false;
  return rel.endsWith(".md") || rel.endsWith(SKILL_FILE);
}

function addEdges(job) {
  const text = readText(absOf(job.root, job.rel));
  if (!text) return;
  for (const target of targetsOf(job, text)) {
    job.edges.push({ from: job.rel, to: target });
    job.inbound.set(target, (job.inbound.get(target) || 0) + 1);
  }
}

function targetsOf(job, text) {
  const hits = new Set();
  for (const href of hrefsOf(text)) addHref(hits, job, href);
  for (const token of pathTokens(text)) {
    if (token !== job.rel && job.known.has(token)) hits.add(token);
  }
  return [...hits];
}

function pathTokens(text) {
  return [...text.matchAll(/[A-Za-z0-9_./-]+\.(?:md|mjs|sh|json)/g)].map((match) => match[0]);
}

function hrefsOf(text) {
  return [...text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1].split("#")[0]);
}

function addHref(hits, job, href) {
  const resolved = resolveHref(job.root, job.rel, href);
  if (resolved && job.known.has(resolved)) hits.add(resolved);
}

function resolveHref(root, fromRel, href) {
  if (!href || /^[a-z]+:/i.test(href) || href.startsWith("/")) return "";
  const abs = absOf(parentDir(absOf(root, fromRel)), href);
  if (!exists(abs)) return "";
  return relOf(root, resolveLink(abs) || abs);
}

function addSymlinkEdges(root, inbound, edges) {
  for (const rel of gitFiles(root)) addOneSymlink({ root, rel, inbound, edges });
}

function addOneSymlink(job) {
  const path = absOf(job.root, job.rel);
  if (!isLink(path) || !job.rel.endsWith(SKILL_FILE)) return;
  const target = relOf(job.root, resolveLink(path) || "");
  if (!target) return;
  job.edges.push({ from: job.rel, to: target });
  job.inbound.set(target, (job.inbound.get(target) || 0) + 1);
}
