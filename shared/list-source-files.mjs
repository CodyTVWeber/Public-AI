import { existsSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

export function listSourceFiles(repoRoot, config) {
  const out = [];
  for (const root of config.roots) {
    const abs = resolve(repoRoot, root);
    if (!existsSync(abs)) continue;
    walkDir({ abs, repoRoot, config, out });
  }
  out.sort();
  return unique(out);
}

export function matchGlob(path, pattern) {
  for (const expanded of expandBraces(pattern)) {
    if (globRegex(expanded).test(path)) return true;
  }
  return false;
}

function walkDir(ctx) {
  const relDir = slash(relative(ctx.repoRoot, ctx.abs)) || ".";
  if (relDir !== "." && excluded(relDir + "/", ctx.config.exclude)) return;
  for (const entry of readdirSync(ctx.abs, { withFileTypes: true })) {
    if (entry.name === "." || entry.name === "..") continue;
    const full = join(ctx.abs, entry.name);
    const rel = slash(relative(ctx.repoRoot, full));
    if (entry.isDirectory()) {
      if (excluded(rel + "/", ctx.config.exclude)) continue;
      walkDir({ ...ctx, abs: full });
      continue;
    }
    if (!entry.isFile()) continue;
    if (!included(rel, ctx.config.include)) continue;
    if (excluded(rel, ctx.config.exclude)) continue;
    ctx.out.push(rel);
  }
}

function included(rel, patterns) {
  return patterns.some((pattern) => matchGlob(rel, pattern));
}

function excluded(rel, patterns) {
  return patterns.some((pattern) => matchGlob(rel, pattern));
}

function expandBraces(pattern) {
  const match = pattern.match(/^(.*)\{([^{}]+)\}(.*)$/);
  if (!match) return [pattern];
  return match[2].split(",").flatMap((part) => expandBraces(match[1] + part + match[3]));
}

function globRegex(pattern) {
  return new RegExp(`^${globBody(pattern)}$`);
}

function globBody(pattern) {
  let body = "";
  let index = 0;
  while (index < pattern.length) {
    const piece = globPiece(pattern, index);
    body += piece.text;
    index = piece.next;
  }
  return body;
}

const GLOBSTAR_SLASH_LEN = 3;

function globPiece(pattern, index) {
  if (pattern.startsWith("**/", index)) return { text: "(?:.*/)?", next: index + GLOBSTAR_SLASH_LEN };
  if (pattern[index] === "*" && pattern[index + 1] === "*") return { text: ".*", next: index + 2 };
  if (pattern[index] === "*") return { text: "[^/]*", next: index + 1 };
  if (pattern[index] === "?") return { text: "[^/]", next: index + 1 };
  return { text: escapeRegex(pattern[index]), next: index + 1 };
}

function escapeRegex(ch) {
  return /[.+^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}

function slash(path) {
  return path.split(sep).join("/");
}

function unique(items) {
  return [...new Set(items)];
}
