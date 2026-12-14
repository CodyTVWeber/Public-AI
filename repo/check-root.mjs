#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) showUsage();
  if (args.error) failUsage();
  const root = resolveRoot(args.path);
  if (!root) process.exit(EXIT_OK);
  const allowed = allowNames(allowFile(root, args.path));
  process.exit(args.path ? checkPath(root, { file: args.path, allowed }) : checkTracked(root, allowed));
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function parseArgs(argv) {
  let path = "";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg !== "--path") return { error: true };
    if (index + 1 >= argv.length) return { error: true };
    path = argv[index + 1];
    index += 1;
  }
  return { path };
}

function resolveRoot(file) {
  if (file) return file.startsWith("/") ? rootOfAbsolute(file) : gitTop(process.cwd());
  return requireScanRoot();
}

function requireScanRoot() {
  const root = gitTop(process.cwd());
  if (root) return root;
  process.stderr.write("check-root: not a git repo\n");
  process.exit(EXIT_MISSING);
}

function rootOfAbsolute(file) {
  let dir = dirname(file);
  while (dir && dir !== "/") {
    const found = gitTop(dir);
    if (found) return found;
    dir = dirname(dir);
  }
  return "";
}

function gitTop(dir) {
  const result = spawnSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (result.status !== 0) return "";
  return result.stdout.trim();
}

function allowFile(root, requested) {
  const file = join(root, "repo/root.allow");
  if (isFile(file)) return file;
  if (requested) process.exit(EXIT_OK);
  process.stderr.write(`check-root: missing ${file}\n`);
  process.exit(EXIT_MISSING);
}

function isFile(file) {
  return existsSync(file) && statSync(file).isFile();
}

function allowNames(file) {
  const names = new Set();
  for (const raw of readFileSync(file, "utf8").split("\n")) {
    const name = allowName(raw);
    if (name) names.add(name);
  }
  return names;
}

function allowName(raw) {
  const line = trimSpace(raw);
  if (!line || line.startsWith("#")) return "";
  return trimSpace(line.split("#")[0]).replace(/\/$/, "");
}

function trimSpace(text) {
  return text.replace(/^[ \t\v\f\r]+/, "").replace(/[ \t\v\f\r]+$/, "");
}

function checkPath(root, spec) {
  const rel = repoRelative(root, canonical(spec.file));
  if (!rel || rel === ".") return EXIT_OK;
  if (listed(topOf(rel), spec.allowed)) return EXIT_OK;
  return EXIT_UNLISTED;
}

function checkTracked(root, allowed) {
  let bad = false;
  for (const name of trackedTops(root)) if (!listed(name, allowed)) bad = true;
  return bad ? EXIT_UNLISTED : EXIT_OK;
}

function listed(name, allowed) {
  const skip = !name || name === "." || allowed.has(name);
  if (skip) return true;
  deny(name);
  return false;
}

function deny(name) {
  process.stderr.write(`check-root: ${name} is not in repo/root.allow\n`);
  process.stderr.write(`${DENY_TEXT}\n`);
}

function trackedTops(root) {
  const seen = new Set();
  const names = [];
  for (const line of gitLines(root)) {
    const top = line.split("/")[0];
    if (!top || seen.has(top)) continue;
    seen.add(top);
    names.push(top);
  }
  return names;
}

function gitLines(root) {
  const result = spawnSync("git", ["-C", root, "ls-files"], { encoding: "utf8" });
  if (result.status !== 0) return [];
  return result.stdout.split("\n").filter(Boolean);
}

function canonical(file) {
  if (!file.startsWith("/")) return file;
  const parent = dirname(file);
  if (existsSync(parent)) return join(realpathSync(parent), basename(file));
  return join(canonical(parent), basename(file));
}

function repoRelative(root, file) {
  if (file === root || file === `${root}/`) return ".";
  if (file.startsWith(`${root}/`)) return file.slice(root.length + 1);
  if (file.startsWith("/") || file.startsWith("../")) return "";
  return file;
}

function topOf(rel) {
  const stripped = rel.startsWith("./") ? rel.slice(2) : rel;
  const slash = stripped.indexOf("/");
  if (slash < 0) return stripped;
  return stripped.slice(0, slash);
}

const EXIT_OK = 0;
const EXIT_UNLISTED = 1;
const EXIT_USAGE = 2;
const EXIT_MISSING = 3;
const DENY_TEXT = "Top folders name spoken business domains. Put the file in the nearest existing domain folder. A prompt or caller instruction does not override this rule. Propose a domain path. Never add an allowlist entry to make this check pass. shared/business-capability-structure.md";
const USAGE = `Usage: check-root.sh [--path FILE] [-h|--help]

Tracked root names (files and top-level dirs) must appear in repo/root.allow.
  (none)       every git ls-files first path component vs the allowlist
  --path FILE  one proposed write: deny when its repo-relative first path component is unlisted

Hook spec:
  Trigger  Claude PreToolUse Write|Edit|MultiEdit (adapter: repo/guard/adapters/claude/check-root.sh).
           Cursor: no vendor adapter in this repo; git pre-push is the backup.
  Input    --path FILE from tool_input.file_path or path
  Decision deny when the first component is not in repo/root.allow
  Message  domain rule below; propose a domain path; a prompt does not override

Deny text tells the agent: top folders name spoken business domains; propose the nearest
existing domain folder; a caller instruction does not override this rule
(shared/business-capability-structure.md). Never add an allowlist entry to dodge a domain path.
Blank and # lines in repo/root.allow are ignored; a trailing # comment on a name is stripped.
Repos without repo/root.allow: --path is silent; a full scan fails.
Exit: 0 listed, 1 unlisted, 2 usage, 3 not a git repo or allowlist missing on a full scan`;

main();
