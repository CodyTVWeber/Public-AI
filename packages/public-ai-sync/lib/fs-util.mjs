import {
  cpSync,
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

export function rmIfExists(path) {
  if (existsSync(path)) rmSync(path, { recursive: true, force: true });
}

export function copyTree(src, dest) {
  cpSync(src, dest, COPY_OPTS);
}

export function listFiles(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  walkFiles({ root: dir, rel: "", out });
  return out;
}

export function materializeSkillFiles(root) {
  if (!existsSync(root)) return;
  walkSkills(root);
}

function walkFiles(state) {
  const here = state.rel ? join(state.root, state.rel) : state.root;
  for (const name of readdirSync(here)) {
    const child = state.rel ? join(state.rel, name) : name;
    if (statSync(join(state.root, child)).isDirectory()) walkFiles({ ...state, rel: child });
    else state.out.push(child);
  }
}

function walkSkills(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkSkills(path);
    else if (entry.name === SKILL_MD) materializeSkill(path);
  }
}

function materializeSkill(path) {
  if (!lstatSync(path).isSymbolicLink()) return;
  const body = skillBody(path);
  if (body === null) return;
  unlinkSync(path);
  writeFileSync(path, body);
}

function skillBody(path) {
  const through = readIfFile(path);
  if (through !== null) return through;
  return siblingBody(dirname(path));
}

function siblingBody(dir) {
  const named = readIfFile(join(dir, `${basename(dir)}.md`));
  if (named !== null) return named;
  const only = onlyOtherMd(dir);
  return only ? readIfFile(only) : null;
}

function onlyOtherMd(dir) {
  const names = readdirSync(dir).filter((name) => name.endsWith(".md") && name !== SKILL_MD);
  if (names.length !== 1) return null;
  return join(dir, names[0]);
}

function readIfFile(path) {
  try {
    return readExistingFile(path);
  } catch (err) {
    return ignoreUnreadable(err);
  }
}

function readExistingFile(path) {
  if (!existsSync(path) || lstatSync(path).isDirectory()) return null;
  return readFileSync(path);
}

function ignoreUnreadable(_err) {
  return null;
}

const SKILL_MD = "SKILL.md";
const COPY_OPTS = { recursive: true, verbatimSymlinks: true };
