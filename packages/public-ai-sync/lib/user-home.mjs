import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_REF, DEFAULT_SOURCE } from "./config.mjs";
import { SyncError } from "./errors.mjs";
import { cloneCheckout } from "./fetch-source.mjs";

export function runUser(argv, job = {}) {
  if (argv.includes("-h") || argv.includes("--help")) {
    return writeUsage(process.stdout, 0);
  }
  return runParsed(argv, job);
}

function runParsed(argv, job) {
  const opts = parseUserArgs(argv);
  if (!opts) return writeUsage(process.stderr, 2);
  const env = job.env || process.env;
  const binDir = job.binDir || thisLibDir();
  const located = locatePack({ env, home: opts.home, binDir, check: opts.check });
  return installAt(located, opts);
}

function writeUsage(stream, code) {
  stream.write(`${USAGE}\n`);
  return code;
}

function installAt(located, opts) {
  try {
    return spawnInstaller(located.pack, opts);
  } finally {
    dropEphemeral(located);
  }
}

function parseUserArgs(argv) {
  let home = "";
  let check = false;
  let sawHome = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") check = true;
    else if (arg === "--home") {
      home = argv[i + 1] ?? "";
      if (!home || home.startsWith("--")) return null;
      sawHome = true;
      i += 1;
    } else return null;
  }
  if (!sawHome) home = homedir();
  if (!home) return null;
  return { home, check };
}

function locatePack(job) {
  const direct = packFrom(job.env.PUBLIC_AI_DIR) || packFromAncestors(job.binDir);
  if (direct) return held(direct);
  return checkout(job);
}

function checkout(job) {
  const source = job.env.PUBLIC_AI_SYNC_SOURCE || DEFAULT_SOURCE;
  const ref = job.env.PUBLIC_AI_SYNC_REF || DEFAULT_REF;
  const local = packFrom(source);
  if (local) return held(local);
  const spec = { source, ref, home: job.home, dest: join(job.home, CACHE_REL) };
  if (job.check) return checkCheckout(spec);
  return held(freshCheckout(spec));
}

function checkCheckout(job) {
  const cached = packFrom(join(job.home, CACHE_REL));
  if (!cached) return ephemeralCheckout(job);
  if (isStale(cached, job)) return held(freshCheckout(job));
  return held(cached);
}

function isStale(cached, job) {
  const remote = gitOut(["ls-remote", "--", job.source, `refs/heads/${job.ref}`]).split(/\s/)[0];
  const local = gitOut(["-C", cached, "rev-parse", "HEAD"]);
  return Boolean(remote) && Boolean(local) && remote !== local;
}

function gitOut(args) {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    timeout: GIT_TIMEOUT_MS,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  return result.status === 0 ? result.stdout.trim() : "";
}

function ephemeralCheckout(job) {
  const dest = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
  return cloneOrDrop(job, dest);
}

function cloneOrDrop(job, dest) {
  try {
    return { pack: freshCheckout({ source: job.source, ref: job.ref, dest }), ephemeral: true };
  } catch (err) {
    rmSync(dest, { recursive: true, force: true });
    throw err;
  }
}

function freshCheckout(job) {
  cloneCheckout(job);
  return requirePack(job.dest);
}

function requirePack(dir) {
  const pack = packFrom(dir);
  if (pack) return pack;
  throw new SyncError("public-ai-user: checkout has no skill installer");
}

function spawnInstaller(pack, opts) {
  const args = [join(pack, MARKER), "--root", pack, "--home", opts.home];
  if (opts.check) args.push("--check");
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  writeStdio(result);
  if (result.error) throw new SyncError(result.error.message);
  return statusOf(result);
}

function writeStdio(result) {
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
}

function statusOf(result) {
  return result.status == null ? 1 : result.status;
}

function packFromAncestors(start) {
  let dir = start;
  while (dir && dir !== dirname(dir)) {
    const hit = packFrom(dir);
    if (hit) return hit;
    dir = dirname(dir);
  }
  return packFrom(dir);
}

function packFrom(dir) {
  if (!dir) return "";
  const root = existingDir(dir);
  if (!root || !existsSync(join(root, MARKER))) return "";
  return root;
}

function existingDir(dir) {
  try {
    return realpathSync(dir);
  } catch (err) {
    return missingDir(err);
  }
}

function missingDir(_err) {
  return "";
}

function held(pack) {
  return { pack, ephemeral: false };
}

function dropEphemeral(located) {
  if (!located.ephemeral) return;
  rmSync(located.pack, { recursive: true, force: true });
}

function thisLibDir() {
  return dirname(fileURLToPath(import.meta.url));
}

const MARKER = join("repo", "install-self-skills.mjs");
const CACHE_REL = join(".public-ai", "src");
const GIT_TIMEOUT_MS = 15000;
const TEMP_PREFIX = "public-ai-user-";
const USAGE = `Usage: public-ai-user [--home DIR] [--check]

Link this pack's skills and install its user rules into a home directory.
  ~/.agents/skills/<name>
  ~/.claude/skills/<name>
  ~/.cursor/skills/<name>
  ~/.grok/skills/<name>
  ~/.claude/rules/public-ai.md
  ~/.gemini/AGENTS.md
  ~/.gemini/GEMINI.md
Inside a checkout, links point at that checkout. Otherwise the pack is cloned
into <home>/.public-ai/src. PUBLIC_AI_DIR selects a checkout.
A real file or foreign link in the home is kept, never removed. A user
~/.claude/CLAUDE.md is never touched.
--check prints the plan and writes no home links.
Exit: 0 ok, 1 drift or conflict, 2 usage`;
