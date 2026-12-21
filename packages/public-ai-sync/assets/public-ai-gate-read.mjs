import { appendFileSync, mkdirSync, realpathSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { installed, note, readSet } from "./public-ai-gate-state.mjs";

const AGENTS_KEY = "AGENTS.md";
const SKILL_KEY = ".cursor/skills/align-to-monitor/SKILL.md";
const AGENTS_REL = /^(?:AGENTS\.md|\.public-ai\/AGENTS\.md)$/;
const SKILL_REL = /^(?:\.cursor|\.agents|\.claude|\.codex)\/skills\/align-to-monitor\/SKILL\.md$/;
const CHAIN_REL = /^(?:\.public-ai\/)?(?:skills|development\/chains)\/align-to-monitor\/SKILL\.md$/;

export function recordRead(ctx, read) {
  const key = readKey(ctx.root, read.path);
  if (!key) return;
  if (!installed(ctx.root)) return note(ctx, "read ignored (before install): " + key);
  if (readSet(ctx.logFile).has(key)) return;
  mkdirSync(ctx.stateDir, { recursive: true });
  appendFileSync(ctx.logFile, key + "\n");
  note(ctx, "read " + key + " via " + read.how);
}

function readKey(root, filePath) {
  for (const rel of relsOf(root, filePath)) {
    const key = keyFor(rel);
    if (key) return key;
  }
  return "";
}

function relsOf(root, filePath) {
  if (!filePath) return [];
  const abs = isAbsolute(filePath) ? filePath : resolve(root, filePath);
  return uniqueRels(slash(relative(root, abs)), realRel(root, abs));
}

function keyFor(rel) {
  if (AGENTS_REL.test(rel)) return AGENTS_KEY;
  if (SKILL_REL.test(rel) || CHAIN_REL.test(rel)) return SKILL_KEY;
  return "";
}

function realRel(root, abs) {
  try {
    return slash(relative(realRoot(root), realpathSync(abs)));
  } catch (err) {
    return noRel(err);
  }
}

function realRoot(root) {
  try {
    return realpathSync(root);
  } catch (err) {
    return keepRoot(root, err);
  }
}

function uniqueRels(named, real) {
  const out = new Set([named]);
  if (real) out.add(real);
  return [...out];
}

function slash(rel) {
  return String(rel).split(sep).join("/");
}

function noRel(_err) {
  return "";
}

function keepRoot(root, _err) {
  return root;
}
