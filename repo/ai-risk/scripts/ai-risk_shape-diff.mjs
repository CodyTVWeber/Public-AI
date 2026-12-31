import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { spawnSync } from "node:child_process";

const SOURCE_EXT = /\.(mjs|cjs|js|jsx|ts|tsx|py|go|rb|java|kt)$/i;
const GLOB_STARSTAR_PREFIX = "**/";

export function readDiff(ctx) {
  const tracked = trackedDiff(ctx);
  if (tracked) return { text: tracked, untracked: false, deleted: /^deleted file/m.test(tracked) };
  return untrackedOrMissing(ctx);
}

export function hasImporters(ctx) {
  const stem = basename(ctx.path).replace(SOURCE_EXT, "");
  if (!stem) return true;
  return importerHits(ctx, stem).length > 0;
}

export function isAddedSource(ctx) {
  return SOURCE_EXT.test(ctx.path) && (ctx.untracked || /^new file/m.test(ctx.text));
}

export function globMatch(glob, path) {
  const re = globRegExp(glob);
  if (re.test(path)) return true;
  if (!glob.startsWith(GLOB_STARSTAR_PREFIX)) return false;
  return globRegExp(glob.slice(GLOB_STARSTAR_PREFIX.length)).test(path);
}

function trackedDiff(ctx) {
  const args = ctx.base ? ["diff", ctx.base, "--", ctx.path] : ["diff", "HEAD", "--", ctx.path];
  const tracked = spawnSync("git", args, { cwd: ctx.root, encoding: "utf8" });
  return tracked.stdout || "";
}

function untrackedOrMissing(ctx) {
  const full = join(ctx.root, ctx.path);
  if (!existsSync(full)) return { text: "deleted file\n", untracked: false, deleted: true };
  if (!isUntracked(ctx)) return { text: "", untracked: false, deleted: false };
  return { text: `new file\n${readFileSync(full, "utf8")}`, untracked: true, deleted: false };
}

function isUntracked(ctx) {
  const listed = spawnSync("git", ["ls-files", "--others", "--exclude-standard", "--", ctx.path], {
    cwd: ctx.root,
    encoding: "utf8",
  });
  return Boolean((listed.stdout || "").trim());
}

function importerHits(ctx, stem) {
  const hit = spawnSync("git", ["--no-pager", "grep", "-l", "-F", stem, "--", ":!node_modules"], {
    cwd: ctx.root,
    encoding: "utf8",
  });
  return listedFiles(hit.stdout).filter((path) => path !== ctx.path);
}

function listedFiles(stdout) {
  return (stdout || "").split("\n").filter(Boolean);
}

function globRegExp(glob) {
  return new RegExp(`^${globBody(glob)}$`, "i");
}

function globBody(glob) {
  const slashed = glob.replaceAll("\\", "/");
  const escaped = slashed.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  return escaped.replaceAll("**", "\0").replaceAll("*", "[^/]*").replaceAll("\0", ".*");
}
