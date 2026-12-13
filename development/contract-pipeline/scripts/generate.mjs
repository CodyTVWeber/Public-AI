#!/usr/bin/env node
import { rmSync } from "node:fs";
import { join } from "node:path";
import { EXIT, die, loadJson, readOrDie, sha256File, writeJson, writeText } from "../lib/common.mjs";
import { parseCli, requireOptions } from "../lib/cli.mjs";
import { buildDocx, buildPdf } from "../lib/formats.mjs";
import { markdownToHtml } from "../lib/markdown.mjs";
import { leafPaths, renderTemplate } from "../lib/template.mjs";

const FORMATS = ["md", "html", "pdf", "docx"];

const HELP = `usage: generate.mjs --variables VARIABLES.json --template TEMPLATE.md --out DIR [--name NAME]
                   [--formats md,html,pdf,docx] [--strict-unused]
Build documents from variables.json + template; fail on unresolved placeholders.
placeholders: {{var}} or {{group.key}}; every placeholder must resolve, else exit 1 and nothing is written.
docx: built by code (no external tool). pdf: needs pandoc; missing tool -> skipped with reason in manifest.json.
out:  DIR/NAME.<fmt>, DIR/manifest.json (sha256 of variables, template, every output; no timestamps)
exit: 0 ok, 1 unresolved placeholder / unused with --strict-unused, 2 usage, 3 input error
Outputs are build artifacts: change variables.json or the template, never the output.`;

function main() {
  const { values } = parseCli(process.argv.slice(2), {
    help: HELP,
    options: {
      variables: { type: "string" }, template: { type: "string" }, out: { type: "string" },
      name: { type: "string", default: "document" }, formats: { type: "string", default: "md,html" },
      "strict-unused": { type: "boolean" },
    },
  });
  requireOptions(values, ["variables", "template", "out"]);
  const formats = parseFormats(values.formats);
  const variables = loadJson(values.variables);
  const table = variables.vars ?? variables;
  const { output, missing, used } = renderTemplate(readOrDie(values.template), table);
  process.exit(build({ values, formats, table, output, missing, used }));
}

function parseFormats(list) {
  const formats = list.split(",").map((f) => f.trim()).filter(Boolean);
  const bad = formats.filter((f) => !FORMATS.includes(f));
  if (bad.length) die(`unknown formats [${bad.join(", ")}]; choose from [${FORMATS.join(", ")}]`);
  return formats;
}

function build({ values, formats, table, output, missing, used }) {
  for (const path of missing) process.stderr.write(`fail: unresolved placeholder {{${path}}}\n`);
  if (missing.length) return EXIT.FAIL;
  if (output.includes("{{") || output.includes("}}")) {
    process.stderr.write("fail: malformed placeholder left in output\n");
    return EXIT.FAIL;
  }
  const unused = leafPaths(table).filter((p) => !used.has(p)).sort();
  for (const u of unused) process.stderr.write(`warn: unused variable ${u}\n`);
  if (unused.length && values["strict-unused"]) return EXIT.FAIL;
  writeOutputs({ values, formats, markdown: output, unused });
  return EXIT.OK;
}

function convertFormat(format, paths, markdown) {
  if (format === "pdf") return buildPdf(paths.html, paths.pdf);
  if (format === "docx") return buildDocx(markdown, paths.docx);
  return null;
}

function writeOutputs({ values, formats, markdown, unused }) {
  const paths = Object.fromEntries(FORMATS.map((f) => [f, join(values.out, `${values.name}.${f}`)]));
  writeText(paths.md, markdown);
  writeText(paths.html, markdownToHtml(markdown, values.name));
  const outputs = {};
  const skipped = {};
  for (const format of formats) {
    const reason = convertFormat(format, paths, markdown);
    if (reason) skipped[format] = reason;
    else outputs[`${values.name}.${format}`] = sha256File(paths[format]);
  }
  for (const format of ["md", "html"]) if (!formats.includes(format)) rmSync(paths[format]);
  const inputs = { variables: sha256File(values.variables), template: sha256File(values.template) };
  writeJson(join(values.out, "manifest.json"), { inputs, outputs, skipped, unused_variables: unused });
  console.log(`built=${JSON.stringify(Object.keys(outputs).sort())} skipped=${JSON.stringify(skipped)} unresolved=0`);
}

main();
