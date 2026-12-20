import {
  absOf, exists, gitFiles, isDir, joinPath, listDir, parentDir, readText, relOf, resolveLink,
} from "./ai-health_fs.mjs";
import { ENTRY_FILES, MANIFEST_REL, SKILL_FILE, SKILL_ROOTS, START_HERE } from "./ai-health_const.mjs";

export function checkReach(root) {
  const reached = walkReach(root);
  const skills = authoredSkills(root);
  const unreachable = skills.filter((rel) => !hitSkill(reached, rel));
  return {
    reached: [...reached].sort(),
    unreachable,
    hard: unreachable.map((path) => ({ hard: true, kind: "reach", path, detail: "SKILL.md unreachable" })),
  };
}

export function walkReach(root) {
  const state = { root, files: gitFiles(root), reached: new Set(), queue: seedPaths(root) };
  state.index = skillIndex(state.files);
  while (state.queue.length) visit(state, state.queue.shift());
  return state.reached;
}

function seedPaths(root) {
  const seeds = [...ENTRY_FILES, START_HERE, MANIFEST_REL];
  for (const skillRoot of SKILL_ROOTS) seeds.push(...skillRootSeeds(root, skillRoot));
  return seeds.filter((rel) => exists(absOf(root, rel)));
}

function skillRootSeeds(root, skillRoot) {
  const dir = absOf(root, skillRoot);
  if (!isDir(dir)) return [];
  return listDir(dir).map((entry) => `${skillRoot}/${entry.name}/${SKILL_FILE}`);
}

function visit(state, rel) {
  const path = absOf(state.root, rel);
  const resolved = resolveLink(path) || path;
  const key = exists(resolved) ? relOf(state.root, resolved) : rel;
  if (state.reached.has(rel) || state.reached.has(key)) return;
  state.reached.add(rel);
  state.reached.add(key);
  markSiblings(state, resolved);
  enqueueRefs(state, resolved);
}

function markSiblings(state, resolved) {
  if (!resolved.endsWith(SKILL_FILE)) return;
  const dir = parentDir(resolved);
  if (!isDir(dir)) return;
  for (const file of listDir(dir)) markSiblingFile(state, dir, file);
}

function markSiblingFile(state, dir, file) {
  if (file.isDirectory()) return;
  state.reached.add(relOf(state.root, joinPath(dir, file.name)));
}

function enqueueRefs(state, path) {
  const text = readText(path);
  if (!text) return;
  for (const href of markdownHrefs(text)) pushHref(state, path, href);
  for (const name of skillMentions(text)) state.queue.push(...(state.index.get(name) || []));
}

function pushHref(state, path, href) {
  const next = resolveHref(state.root, path, href);
  if (next) state.queue.push(next);
}

function markdownHrefs(text) {
  return [...text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1].split("#")[0]).filter(Boolean);
}

function resolveHref(root, fromPath, href) {
  if (/^[a-z]+:/i.test(href) || href.startsWith("/")) return "";
  const abs = absOf(parentDir(fromPath), href);
  if (!exists(abs)) return "";
  return relOf(root, resolveLink(abs) || abs);
}

function skillMentions(text) {
  return [...text.matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]);
}

function skillIndex(files) {
  const map = new Map();
  for (const rel of files.filter((item) => item.endsWith(SKILL_FILE))) addSkill(map, rel);
  return map;
}

function addSkill(map, rel) {
  const name = skillNameOf(rel);
  const list = map.get(name) || [];
  list.push(rel);
  map.set(name, list);
}

function skillNameOf(rel) {
  const parts = rel.split("/");
  return parts[parts.length - 2] || "";
}

function authoredSkills(root) {
  return gitFiles(root).filter(isAuthoredSkill);
}

function isAuthoredSkill(rel) {
  if (!rel.endsWith(`/${SKILL_FILE}`) && rel !== SKILL_FILE) return false;
  if (rel.startsWith(".") || rel.startsWith("test-consumer/")) return false;
  return true;
}

function hitSkill(reached, rel) {
  if (reached.has(rel)) return true;
  const dir = rel.slice(0, -SKILL_FILE.length);
  return [...reached].some((item) => item.startsWith(dir));
}
