#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { EXIT, die } from "../lib/common.mjs";
import { parseCli, requireOptions } from "../lib/cli.mjs";
import { findChrome, renderPdf } from "../lib/web/print.mjs";

const HELP = `usage: pdf.mjs --html DOC.html --out DOC.pdf [--header TEXT] [--page-numbers on|off] [--chrome PATH]
Prints a document HTML page to a print/sign-ready PDF with headless Chrome or Chromium (--print-to-pdf).
Adds Letter @page margins, "Page N of M" footers (skipped when the document already prints counter(pages); --page-numbers off forces none), an optional running header, break-inside:avoid on tables,
diagrams, figures and signature blocks, shrinks preformatted tables to fit the page width, and hides web chrome (nav bars, skin toggles, Requirements References markers).
Chrome: --chrome, else $CHROME, else google-chrome / chromium on PATH.
exit: 0 ok, 1 render failed, 2 usage, 3 no browser`;

const { values } = parseCli(process.argv.slice(2), { help: HELP, options: { html: { type: "string" }, out: { type: "string" }, header: { type: "string" }, "page-numbers": { type: "string" }, chrome: { type: "string" } } });
requireOptions(values, ["html", "out"]);
if (![undefined, "on", "off"].includes(values["page-numbers"])) die("--page-numbers must be on or off", EXIT.USAGE);
const chrome = findChrome(values.chrome);
if (!chrome) die("no headless Chrome/Chromium found (use --chrome or $CHROME)", EXIT.INPUT);
mkdirSync(dirname(values.out), { recursive: true });
const result = renderPdf({ input: values.html, output: values.out, header: values.header, chrome, pageNumbers: values["page-numbers"] !== "off" });
if (!result.ok) die("PDF render failed: " + result.stderr.slice(0, 400), EXIT.FAIL);
console.log("OK " + values.out);
