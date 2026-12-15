#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validateSpec, DEFAULT_MAX_NODES, MAX_PER_COLUMN, EXTRA_NODES } from "./flow-diagram_spec.mjs";
import { renderHtml } from "./flow-diagram_html.mjs";
import { renderFlow } from "./flow-diagram_svg.mjs";

const USAGE = `usage: flow-diagram.mjs SPEC.json [--out DIR] [--max-nodes N]
Writes DIR/<flow id>.svg per flow and DIR/index.html with all flows (default DIR: .).
Spec: {"title", "flows":[{"id","title","description","notes":["footnote"],
  "nodes":[{"id","kind","label","ref","href"}],
  "edges":[{"from","to","label","note","manual","gap","ref","href"}]}]}
kind: actor | service | db | saas. Steps number by edge order. manual: orange dashed. gap: red GAP tag.
description, notes, and edge note are optional; index.html shows them with a numbered step list.
Layout: roots may branch into rows. Edge labels wrap at 22 chars (max 48). Parallel edges between a pair draw offset.
Size caps per flow: max ${DEFAULT_MAX_NODES} columns (N), max ${MAX_PER_COLUMN} nodes per column, max N+${EXTRA_NODES} nodes. Split a larger flow by phase.`;

function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) return exit(0, USAGE, process.stdout);
  const { file, out, maxNodes } = parseArgs(args);
  if (!file) return exit(2, USAGE);
  const spec = readSpec(file);
  const errors = validateSpec(spec, maxNodes);
  if (errors.length) return exit(1, errors.map((e) => `flow-diagram: ${e}`).join("\n"));
  writeOutputs(spec, out);
}

function parseArgs(args) {
  const opts = { file: null, out: ".", maxNodes: DEFAULT_MAX_NODES };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out") opts.out = args[++i];
    else if (args[i] === "--max-nodes") opts.maxNodes = Number(args[++i]);
    else if (!opts.file && !args[i].startsWith("-")) opts.file = args[i];
    else return { file: null };
  }
  return opts;
}

function readSpec(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return exit(2, `flow-diagram: cannot read ${file}: ${error.message}`);
  }
}

function writeOutputs(spec, out) {
  mkdirSync(out, { recursive: true });
  const svgs = spec.flows.map((flow) => renderFlow(flow));
  spec.flows.forEach((flow, i) => writeFileSync(join(out, `${flow.id}.svg`), svgs[i]));
  writeFileSync(join(out, "index.html"), renderHtml(spec, svgs));
  process.stdout.write(`${spec.flows.length} flows -> ${out}\n`);
}

function exit(code, message, stream = process.stderr) {
  stream.write(`${message}\n`);
  process.exit(code);
}

main();
