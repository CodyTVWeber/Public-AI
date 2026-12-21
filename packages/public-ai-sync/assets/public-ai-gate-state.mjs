import { appendFileSync, mkdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const SESSION_MAX = 120;
const SESSION_CHARS = /[^A-Za-z0-9_.-]/g;
const AGENTS_KEY = "AGENTS.md";
const SKILL_KEY = ".cursor/skills/align-to-monitor/SKILL.md";
const MARKERS = [SKILL_KEY, AGENTS_KEY];

export function contextOf(event) {
  const root = resolveRoot(event);
  const session = sessionId(event);
  const stateDir = join(gitDir(root) || join(root, ".public-ai-gate-state"), "public-ai-gate", session);
  return { root, session, stateDir, env: process.env, logFile: join(stateDir, "reads.log") };
}

export function installed(root) {
  return MARKERS.every((rel) => isFile(join(root, rel)));
}

export function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch (err) {
    return ignoreError(err);
  }
}

export function missingReads(ctx) {
  const seen = readSet(ctx.logFile);
  return [AGENTS_KEY, SKILL_KEY].filter((key) => !seen.has(key));
}

export function readSet(file) {
  const seen = new Set();
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) if (line.trim()) seen.add(line.trim());
  } catch (err) {
    ignoreError(err);
  }
  return seen;
}

export function note(ctx, line) {
  try {
    mkdirSync(ctx.stateDir, { recursive: true });
    appendFileSync(join(ctx.stateDir, "gate.log"), new Date().toISOString() + " " + line + "\n");
  } catch (err) {
    ignoreError(err);
  }
}

export function ignoreError(_err) {
  return false;
}

function resolveRoot(event) {
  const listed = Array.isArray(event.workspace_roots) ? event.workspace_roots[0] : "";
  return resolve(process.env.CURSOR_PROJECT_DIR || listed || event.workspaceRoot || process.cwd());
}

function sessionId(event) {
  const raw = String(event.conversation_id || event.sessionId || event.session_id || "nosession");
  return raw.replace(SESSION_CHARS, "_").slice(0, SESSION_MAX);
}

function gitDir(root) {
  try {
    return readGit(root, join(root, ".git"));
  } catch (err) {
    return noGit(err);
  }
}

function readGit(root, git) {
  const stat = statSync(git);
  if (stat.isDirectory()) return git;
  return gitFile(root, git);
}

function gitFile(root, git) {
  const match = readFileSync(git, "utf8").match(/gitdir:\s*(.+)/);
  return match ? resolve(root, match[1].trim()) : null;
}

function noGit(_err) {
  return null;
}
