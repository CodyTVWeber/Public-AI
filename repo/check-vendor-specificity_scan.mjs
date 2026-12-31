import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { allowedHit, isConfigPath, parseInlineAllows } from "./check-vendor-specificity_allow.mjs";

export function loadConfig(root, rel = "repo/vendor-patterns.json") {
  const raw = JSON.parse(readFileSync(join(root, rel), "utf8"));
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) {
    throw new Error("vendor-patterns: rules must be a non-empty array");
  }
  return {
    configPath: raw.configPath || rel,
    extensions: new Set(raw.extensions || []),
    skipPath: new RegExp(raw.skipPath || "$^"),
    inlineMarker: raw.inlineMarker || "",
    rules: raw.rules.map(compileRule),
    allows: raw.allow || [],
  };
}

export function scanRoot(spec) {
  const hits = [];
  for (const rel of selectFiles(spec.root, spec.mode)) {
    if (!shouldScan(rel, spec.config)) continue;
    hits.push(...scanFile({ root: spec.root, rel, config: spec.config }));
  }
  return hits;
}

export function formatHit(hit) {
  return `${hit.file}:${hit.lineNo}: ${hit.ruleId} (${hit.category}): ${hit.hint}`;
}

export function selectFiles(root, mode) {
  if (mode.kind === "all") return gitLines(root, ["ls-files"]);
  if (mode.kind === "staged") {
    return gitLines(root, ["diff", "--cached", "--name-only", "--diff-filter=ACM"]);
  }
  return filesInRange(root, mode.range);
}

function compileRule(rule) {
  if (!rule.id || !rule.category || !rule.pattern || !rule.hint) {
    throw new Error("vendor-patterns: each rule needs id, category, pattern, hint");
  }
  return {
    id: rule.id,
    category: rule.category,
    hint: rule.hint,
    re: new RegExp(rule.pattern, rule.flags || "g"),
  };
}

function shouldScan(rel, config) {
  if (!rel || config.skipPath.test(rel)) return false;
  if (isConfigPath(rel, config.configPath)) return false;
  if (config.extensions.size === 0) return true;
  const dot = rel.lastIndexOf(".");
  if (dot < 0) return false;
  return config.extensions.has(rel.slice(dot));
}

function scanFile(spec) {
  const text = readText(join(spec.root, spec.rel));
  if (text === null || text.includes("\u0000")) return [];
  const hits = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    hits.push(...scanLine({ rel: spec.rel, line: lines[index], lineNo: index + 1, config: spec.config }));
  }
  return hits;
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function scanLine(spec) {
  const inline = parseInlineAllows(spec.line, spec.config.inlineMarker);
  const hits = [];
  for (const rule of spec.config.rules) {
    rule.re.lastIndex = 0;
    if (!rule.re.test(spec.line)) continue;
    const hit = {
      file: spec.rel,
      lineNo: spec.lineNo,
      line: spec.line,
      ruleId: rule.id,
      category: rule.category,
      hint: rule.hint,
    };
    if (allowedHit({ hit, allows: spec.config.allows, inline })) continue;
    hits.push(hit);
  }
  return hits;
}

function filesInRange(root, range) {
  const names = new Set();
  for (const line of gitLines(root, ["diff", "--name-only", "--diff-filter=ACM", range])) {
    if (line) names.add(line);
  }
  return [...names];
}

function gitLines(root, args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) return [];
  return result.stdout.split("\n").map((line) => line.replace(/\r$/, "")).filter(Boolean);
}
