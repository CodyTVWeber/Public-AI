#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { exitUsage as usage } from "../../shared/exit-usage.mjs";
import { buildQueue } from "./morning-brief_queue.mjs";
import { pad2 } from "./morning-brief_queue-time.mjs";

export async function runQueueCli() {
  const values = flags();
  if (values.help) {
    console.log(DESCRIPTION);
    return;
  }
  requireCli(values);
  const today = values.date ?? isoToday();
  const queue = buildQueue(todosOf(loadJson(values.in, "input")), loadJson(values.config, "config"), today);
  await writeOutputs(queue, values);
}

function requireCli(values) {
  if (!values.in) usage("--in is required");
  if (!values.config) usage("--config is required");
  if (!values.out) usage("--out is required");
}

async function writeOutputs(queue, values) {
  const { writeLedgerPdf, renderLedgerPng } = await import("./morning-brief_ledger-pdf.mjs");
  const layout = writeLedgerPdf(values.out, queue);
  if (values.png) reportPng(renderLedgerPng(values.out, pngBase(values.out)));
  printResult({ queue, layout, json: values.json });
}

function printResult(job) {
  if (job.json) {
    console.log(JSON.stringify({ queue: job.queue, layout: job.layout }, null, 2));
    return;
  }
  const layout = job.layout;
  console.log(`y=${layout.y} clearance=${layout.clearance} overflow=${layout.overflow}`);
}

function reportPng(result) {
  if (result.ok) {
    process.stderr.write(`${result.path}\n`);
    return;
  }
  process.stderr.write(`queue: ${result.reason}\n`);
}

function pngBase(pdfPath) {
  return String(pdfPath).replace(/\.pdf$/i, "") || pdfPath;
}

function todosOf(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.todos)) return raw.todos;
  usage("queue: --in must be a todo array or { todos }");
}

function loadJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    failJson(label);
  }
}

function failJson(label) {
  process.stderr.write(`queue: ${label} is not JSON\n`);
  process.exit(1);
}

function flags() {
  try {
    return readArgv();
  } catch (err) {
    usage(`${DESCRIPTION}\n${err.message}`);
  }
}

function readArgv() {
  return parseArgs({
    options: {
      in: strFlag(),
      config: strFlag(),
      date: strFlag(),
      out: strFlag(),
      png: { type: BOOL },
      json: { type: BOOL },
      help: { type: BOOL, short: "h" },
    },
  }).values;
}

function strFlag() {
  return { type: STR };
}

function isoToday() {
  const n = new Date();
  return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`;
}

const DESCRIPTION = `Usage: morning-brief_queue-cli.mjs --in FILE --config FILE --out FILE [--date YYYY-MM-DD] [--png] [--json]
Write a one-page navy ledger PDF from todo JSON and a section config JSON.
All titles, sources, footer, and items come from JSON. --png runs pdftoppm. --json prints the queue.
Exit: 0 ok, 1 bad JSON, 2 usage.`;
const STR = "string";
const BOOL = "boolean";

function failCli(err) {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
}

const running = fileURLToPath(import.meta.url) === process.argv[1];
if (running) {
  runQueueCli().catch(failCli);
}
