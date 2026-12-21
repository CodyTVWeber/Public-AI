import { mkdirSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { ignoreError, installed, isFile, note } from "./public-ai-gate-state.mjs";

const INSTALL_TIMEOUT_MS = 240000;
const STDERR_TAIL = 3;
const CONSUMER_INSTALL = "npm install && npx public-ai-sync";
const PACK_INSTALL = "node repo/install-self-skills.mjs";
const PACK_SYNC = "packages/public-ai-sync/bin/sync.mjs";

export function installCommand(root, env = {}) {
  return commandFor(root, env);
}

export function runInstall(ctx) {
  const lock = join(dirname(ctx.stateDir), "install.lock");
  const held = acquireLock(ctx, lock);
  if (held.done) return held.result;
  try {
    return installOnce(ctx);
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

function acquireLock(ctx, lock) {
  mkdirSync(dirname(lock), { recursive: true });
  const deadline = Date.now() + INSTALL_TIMEOUT_MS;
  for (;;) {
    if (tryLock(lock)) return { done: false };
    const early = lockWait({ ctx, lock, deadline });
    if (early) return { done: true, result: early };
  }
}

function installOnce(ctx) {
  if (installed(ctx.root)) return { ok: true, note: "already installed" };
  const result = spawnSync("sh", ["-c", commandFor(ctx.root, ctx.env)], spawnOpts(ctx));
  const ok = result.status === 0 && installed(ctx.root);
  note(ctx, "install exit=" + result.status + " ok=" + ok);
  return { ok, note: installNote(result) };
}

function commandFor(root, env) {
  if (env.PUBLIC_AI_GATE_INSTALL) return env.PUBLIC_AI_GATE_INSTALL;
  if (isFile(join(root, PACK_SYNC))) return PACK_INSTALL;
  return CONSUMER_INSTALL;
}

function lockWait(job) {
  if (installed(job.ctx.root)) return { ok: true, note: "installed by parallel hook" };
  clearStaleLock(job.lock);
  if (Date.now() > job.deadline) return { ok: false, note: "install lock timeout" };
  spawnSync("sleep", ["0.2"]);
  return null;
}

function tryLock(lock) {
  try {
    mkdirSync(lock);
    return true;
  } catch (err) {
    return ignoreError(err);
  }
}

function clearStaleLock(lock) {
  try {
    if (Date.now() - statSync(lock).mtimeMs > INSTALL_TIMEOUT_MS) rmSync(lock, { recursive: true, force: true });
  } catch (err) {
    ignoreError(err);
  }
}

function spawnOpts(ctx) {
  return { cwd: ctx.root, timeout: INSTALL_TIMEOUT_MS, encoding: "utf8", env: spawnEnv(ctx) };
}

function spawnEnv(ctx) {
  return { ...ctx.env, CURSOR_PROJECT_DIR: ctx.root };
}

function installNote(result) {
  const tail = stderrTail(result);
  return tail ? "exit " + result.status + ": " + tail : "exit " + result.status;
}

function stderrTail(result) {
  const text = String(result.stderr || "").trim();
  if (!text) return "";
  return text.split("\n").slice(-STDERR_TAIL).join(" | ");
}
