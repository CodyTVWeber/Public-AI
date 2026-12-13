#!/usr/bin/env node
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EXIT, die, loadJson, requireRequirements, writeJson, writeText } from "../lib/common.mjs";
import { exitWithHelp, parseCli, requireOptions } from "../lib/cli.mjs";
import { scaffoldXref, structuralErrors } from "../lib/xref.mjs";
import { renderHtml, renderMarkdown } from "../lib/xref-render.mjs";

const HELP = `usage: implement.mjs scaffold REQUIREMENTS.json --out DIR
       implement.mjs validate REQUIREMENTS.json XREF.json
       implement.mjs render   REQUIREMENTS.json XREF.json --out DIR
Scaffold/validate xref.json (many-to-many RFP item <-> contract address links) and render views.
  scaffold   create/merge DIR/xref.json (acceptance criteria prefilled)
  validate   structural check only (coverage proof is verify.mjs)
  render     write DIR/xref.md + DIR/xref.html (both directions, clickable)
xref entry: {rfp_id, rfp_hash, acceptance{criterion, evidence}, waiver{status, rationale}|null,
             links[{doc, address, commentary, status}]}  link status: covered|partial|deferred|na
exit: 0 ok, 1 validation failure, 2 usage, 3 input error`;

const COMMANDS = { scaffold: [1, true], validate: [2, false], render: [2, true] };

function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === "-h" || argv[0] === "--help") exitWithHelp(HELP);
  const command = argv[0];
  if (!COMMANDS[command]) die(`expected one of: ${Object.keys(COMMANDS).join(", ")}\n${HELP.split("\n")[0]}`);
  const [positionals, needsOut] = COMMANDS[command];
  const { values, positionals: args } = parseCli(argv.slice(1), { help: HELP, positionals, options: { out: { type: "string" } } });
  if (needsOut) requireOptions(values, ["out"]);
  const requirements = requireRequirements(loadJson(args[0]));
  const run = { scaffold, validate, render }[command];
  process.exit(run(requirements, args[1], values.out));
}

function scaffold(requirements, _xrefPath, out) {
  const path = join(out, "xref.json");
  const xref = scaffoldXref(requirements, existsSync(path) ? loadJson(path) : null);
  writeJson(path, xref);
  console.log(`entries=${xref.entries.length} -> ${path}`);
  return EXIT.OK;
}

function validate(_requirements, xrefPath) {
  const errors = reportErrors(loadJson(xrefPath));
  console.log(`xref structurally valid=${errors.length === 0} errors=${errors.length}`);
  return errors.length ? EXIT.FAIL : EXIT.OK;
}

function render(requirements, xrefPath, out) {
  const xref = loadJson(xrefPath);
  if (reportErrors(xref).length) return EXIT.FAIL;
  writeText(join(out, "xref.md"), renderMarkdown(requirements, xref));
  writeText(join(out, "xref.html"), renderHtml(requirements, xref));
  console.log(`rendered xref.md + xref.html in ${out}`);
  return EXIT.OK;
}

function reportErrors(xref) {
  const errors = structuralErrors(xref);
  for (const e of errors) process.stderr.write(`fail: ${e}\n`);
  return errors;
}

main();
