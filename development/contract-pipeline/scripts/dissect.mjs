#!/usr/bin/env node
import { join } from "node:path";
import { DEFAULT_PREFIX, EXIT, die, readOrDie, writeJson, writeText } from "../lib/common.mjs";
import { parseCli, requireOptions } from "../lib/cli.mjs";
import { buildRequirements } from "../lib/dissect/build.mjs";
import { renderInventory, warningsFor } from "../lib/dissect/report.mjs";

const HELP = `usage: dissect.mjs INPUT.txt --out DIR [--prefix PREFIX] [--strict]
Parse a plain-text RFP into atomic requirements with stable IDs.
  INPUT.txt        plain-text RFP
  --out DIR        output directory: requirements.json, inventory.md
  --prefix PREFIX  ID prefix (default ${DEFAULT_PREFIX})
  --strict         exit 1 on parser warnings
ids:  <PREFIX>-S<sec>[.<sub>]-<nnn>
exit: 0 ok, 1 --strict and warnings, 2 usage, 3 input error`;

function main() {
  const { values, positionals } = parseCli(process.argv.slice(2), {
    help: HELP, positionals: 1,
    options: { out: { type: "string" }, prefix: { type: "string", default: DEFAULT_PREFIX }, strict: { type: "boolean" } },
  });
  requireOptions(values, ["out"]);
  const doc = buildRequirements(readOrDie(positionals[0]), positionals[0], values.prefix);
  if (doc.requirements.length === 0) die("no requirements found; input not a numbered-section plain-text RFP?", EXIT.INPUT);
  const warnings = warningsFor(doc);
  writeJson(join(values.out, "requirements.json"), doc);
  writeText(join(values.out, "inventory.md"), renderInventory(doc, warnings));
  const sections = doc.sections.length;
  console.log(`atomic=${doc.counts.total} sections=${sections} skipped_prose=${doc.counts.skipped_prose} warnings=${warnings.length}`);
  for (const w of warnings) process.stderr.write(`warn: ${w}\n`);
  process.exit(warnings.length && values.strict ? EXIT.FAIL : EXIT.OK);
}

main();
