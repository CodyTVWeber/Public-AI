import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { canonicalRel } from "./config.mjs";

const MARKER = "# public-ai-sync";
const END_MARKER = "# end public-ai-sync";

export function ensureGitignore(root, rels) {
  const file = join(root, ".gitignore");
  const prev = existsSync(file) ? readFileSync(file, "utf8") : "";
  const next = withManagedBlock(prev, ignoreLines(root, rels));
  if (next === prev) return false;
  writeFileSync(file, next);
  return true;
}

export function ignoreLine(root, rel) {
  return formatIgnoreLine(root, rel);
}

function ignoreLines(root, rels) {
  const lines = [];
  for (const rel of rels) addIgnoreLine(lines, formatIgnoreLine(root, rel));
  return lines;
}

function addIgnoreLine(lines, line) {
  if (lines.includes(line)) return;
  lines.push(line);
}

function withManagedBlock(prev, managed) {
  const { prefix, suffix } = splitManaged(prev);
  const body = managed.length ? `${managed.join("\n")}\n` : "";
  return `${formatPrefix(prefix)}${MARKER}\n${body}${END_MARKER}\n${formatSuffix(suffix)}`;
}

function splitManaged(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((row) => row.trim() === MARKER);
  if (start < 0) return { prefix: text, suffix: "" };
  return {
    prefix: lines.slice(0, start).join("\n"),
    suffix: suffixFrom(lines, start),
  };
}

function suffixFrom(lines, start) {
  const end = lines.findIndex((row, i) => i > start && row.trim() === END_MARKER);
  if (end < 0) return suffixAfter(lines, start + 1);
  return lines.slice(end + 1).join("\n");
}

function suffixAfter(lines, start) {
  let end = start;
  while (end < lines.length && isManagedRow(lines[end])) end += 1;
  return lines.slice(end).join("\n");
}

function isManagedRow(row) {
  const trimmed = row.trim();
  return trimmed !== "" && !trimmed.startsWith("#");
}

function formatPrefix(prefix) {
  if (!prefix) return "";
  return prefix.endsWith("\n") ? prefix : `${prefix}\n`;
}

function formatSuffix(suffix) {
  if (!suffix) return "";
  return suffix.endsWith("\n") ? suffix : `${suffix}\n`;
}

function formatIgnoreLine(root, rel) {
  const normalized = canonicalRel(rel) || slashRel(rel);
  const body = bareIgnore(join(root, normalized)) ? normalized : `${normalized}/`;
  return `/${body.replace(/^\//, "")}`;
}

function slashRel(rel) {
  return String(rel).replaceAll("\\", "/").replace(/\/$/, "");
}

function bareIgnore(path) {
  try {
    return linkOrFile(lstatSync(path));
  } catch (err) {
    return missingPath(err);
  }
}

function linkOrFile(stat) {
  return stat.isSymbolicLink() || stat.isFile();
}

function missingPath(_err) {
  return false;
}
