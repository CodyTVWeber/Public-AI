#!/usr/bin/env node
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globMatch } from "./ai-risk_shape-diff.mjs";
import {
  DEFAULT_ALLOW,
  DEFAULT_DENY_EXTRA,
  DEFAULT_MAX_LINES,
} from "./ai-risk_fast-track_defaults.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const USAGE = `Usage: ai-risk_fast-track.mjs [--root DIR] [--tier low|medium|high] [--lines N] [--] <path>...
Evaluates fast-track eligibility. Prints JSON then Change-Path: fast|full.`;

export async function evaluateFastTrack(input) {
  const stack = input.stack || (await loadStack(input.root || process.cwd()));
  const files = input.files || [];
  const tier = input.tier || "medium";
  const lines = Number(input.lines || 0);
  const maxLines = numberOr(stack.fastTrackMaxLines, DEFAULT_MAX_LINES);
  const allow = stack.fastTrackAllowGlobs || DEFAULT_ALLOW;
  const deny = denyGlobs(stack);
  const reasons = buildReasons({ files, tier, lines, maxLines, allow, deny });
  const eligible = reasons.every((row) => row.ok);
  return { eligible, changePath: eligible ? "fast" : "full", tier, lines, maxLines, files, reasons };
}

export function trailerFor(result) {
  return `Change-Path: ${result.changePath}`;
}

export function countChangePaths(bodies) {
  const counts = { fast: 0, full: 0 };
  for (const body of bodies) {
    const hit = String(body).match(/^Change-Path:\s*(fast|full)\s*$/im);
    if (!hit) continue;
    counts[hit[1].toLowerCase()] += 1;
  }
  return counts;
}

export async function runCli(argv, write = (text) => process.stdout.write(text)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    write(`${USAGE}\n`);
    return 0;
  }
  const result = await evaluateFastTrack(opts);
  write(`${JSON.stringify(result)}\n${trailerFor(result)}\n`);
  return 0;
}

function buildReasons(ctx) {
  return [
    tierReason(ctx.tier),
    allowReason(ctx.files, ctx.allow),
    lineReason(ctx.lines, ctx.maxLines),
    denyReason(ctx.files, ctx.deny),
  ];
}

function tierReason(tier) {
  const ok = tier === "low";
  return { check: "tier", ok, detail: ok ? "tier is low" : `tier is ${tier}, need low` };
}

function allowReason(files, allow) {
  const missed = files.filter((path) => !matchesAny(path, allow));
  const ok = missed.length === 0;
  return {
    check: "allowlist",
    ok,
    detail: ok ? "every path is allowlisted" : `not allowlisted: ${missed.join(", ")}`,
  };
}

function lineReason(lines, maxLines) {
  const ok = lines <= maxLines;
  return {
    check: "line_cap",
    ok,
    detail: ok ? `${lines} <= ${maxLines}` : `${lines} exceeds max ${maxLines}`,
  };
}

function denyReason(files, deny) {
  const hit = files.filter((path) => matchesAny(path, deny));
  const ok = hit.length === 0;
  return { check: "deny", ok, detail: ok ? "no denied paths" : `denied: ${hit.join(", ")}` };
}

function denyGlobs(stack) {
  const protectedGlobs = stack.protectedPathGlobs || [];
  const extra = stack.fastTrackDenyGlobs || DEFAULT_DENY_EXTRA;
  const fromMigrations = (stack.migrationDirs || []).map((dir) => `${dir}/**`);
  return unique([...protectedGlobs, ...extra, ...fromMigrations]);
}

function matchesAny(path, globs) {
  const norm = path.replaceAll("\\", "/");
  return globs.some((glob) => globMatch(glob, norm));
}

function numberOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function unique(rows) {
  return [...new Set(rows.map((row) => String(row)).filter(Boolean))];
}

async function loadStack(root) {
  const mod = await loadStackModule(root);
  if (mod) return mod.loadStackPaths(root);
  return {
    protectedPathGlobs: [],
    migrationDirs: [],
    fastTrackAllowGlobs: DEFAULT_ALLOW,
    fastTrackDenyGlobs: DEFAULT_DENY_EXTRA,
    fastTrackMaxLines: DEFAULT_MAX_LINES,
  };
}

async function loadStackModule(root) {
  const candidates = [join(root, "shared/stack-paths.mjs"), join(HERE, "../../../shared/stack-paths.mjs")];
  for (const file of candidates) {
    if (existsSync(file)) return import(pathToFileURL(file).href);
  }
  return null;
}

function parseArgs(argv) {
  const opts = { root: process.cwd(), tier: "medium", lines: 0, files: [], help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "--root") opts.root = argv[++i];
    else if (arg === "--tier") opts.tier = argv[++i];
    else if (arg === "--lines") opts.lines = Number(argv[++i] || 0);
    else if (arg === "--") {
      opts.files.push(...argv.slice(i + 1));
      break;
    }
    else opts.files.push(arg);
  }
  return opts;
}

function ranAsCli() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (ranAsCli()) {
  runCli(process.argv.slice(2)).then((code) => process.exit(code));
}
