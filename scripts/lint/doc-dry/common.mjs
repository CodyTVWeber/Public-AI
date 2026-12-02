import { spawnSync } from "node:child_process";

const GIT_BUFFER = 1 << 28;

export const DOC_EXT = /\.(md|html)$/i;
export const CONFIG_NAME = ".doc-dry.json";

export class UsageError extends Error {}

export function gitRoot(dir) {
  const out = git(["rev-parse", "--show-toplevel"], dir);
  return out ? out.trim() : null;
}

export function git(args, cwd) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: GIT_BUFFER });
  return result.status === 0 ? result.stdout : null;
}

export function positiveInt(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new UsageError(`k must be a positive integer, got ${value}`);
  return n;
}
