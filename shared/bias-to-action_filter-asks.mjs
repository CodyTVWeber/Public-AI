#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const EXIT_USAGE = 2;
const ANSWERED =
  /\b(already|approved|decided|chose|chosen|default|signed|confirmed|picked)\b/i;
const DEFAULT_MARK = /(?:^|\s)(?:\[?default\]?\s*:|default\s*=)\s*(.+)$/i;
const TRAILING_PAREN = /\(([^)]+)\)\s*$/;
const USAGE = `Usage: bias-to-action_filter-asks.mjs [FILE|-] [-h|--help]
JSON array of ask strings or {text, default?} → {open, answered}. Exit 0 ok, 2 usage`;

export function filterAsks(items) {
  const open = [];
  const answered = [];
  for (const item of items ?? []) {
    const row = normalizeItem(item);
    if (!row.text) continue;
    const value = answeredDefault(row);
    if (value) answered.push({ text: row.text, default: value });
    else open.push(row.text);
  }
  return { open, answered };
}

export function answeredDefault(item) {
  const row = normalizeItem(item);
  if (!row.text) return null;
  if (row.default) return row.default;
  const marked = row.text.match(DEFAULT_MARK);
  if (marked) return marked[1].trim();
  const paren = row.text.match(TRAILING_PAREN);
  if (paren && ANSWERED.test(paren[1])) return paren[1].trim();
  return null;
}

function normalizeItem(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const text = String(raw.text ?? raw.ask ?? raw.question ?? "").trim();
    const marked = raw.default != null && String(raw.default).trim() !== "";
    return { text, default: marked ? String(raw.default).trim() : null };
  }
  return { text: String(raw ?? "").trim(), default: null };
}

function main(argv) {
  if (argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }
  process.stdout.write(`${JSON.stringify(filterAsks(readAskList(argv)))}\n`);
}

function readAskList(argv) {
  const path = argv.find((a) => !a.startsWith("-")) ?? "-";
  let text;
  try {
    text = path === "-" ? readFileSync(0, "utf8") : readFileSync(path, "utf8");
  } catch {
    dieUsage("cannot read input");
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    dieUsage("expected JSON array");
  }
  if (!Array.isArray(data)) dieUsage("expected JSON array");
  return data;
}

function dieUsage(message) {
  process.stderr.write(`bias-to-action_filter-asks: ${message}\n`);
  process.exit(EXIT_USAGE);
}

const running = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (running) main(process.argv.slice(2));
