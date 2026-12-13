#!/usr/bin/env node
import { EXIT, die, loadJson, readOrDie, requireRequirements } from "../lib/common.mjs";
import { parseCli, requireOptions } from "../lib/cli.mjs";
import { checkSite } from "../lib/web/check.mjs";
import { parseDocSpecs } from "../lib/web/docs.mjs";
import { markerStyle } from "../lib/web/markers.mjs";
import { parseSkins } from "../lib/web/skins.mjs";
import { loadMounts } from "../lib/web/mount.mjs";
import { loadDocs } from "../lib/web/styled.mjs";
import { buildModel } from "../lib/web/model.mjs";
import { documentPages, writeSite } from "../lib/web/site.mjs";
import { writeCompanions } from "../lib/web/companion.mjs";
import { findChrome } from "../lib/web/print.mjs";
import { LOOPBACK_HOST, serve } from "./serve.mjs";
import { basename } from "node:path";
import { scanRefs } from "../lib/refs.mjs";
import { buildDefs } from "../lib/web/def-model.mjs";
import { loadTheme } from "../lib/web/theme.mjs";

const HELP = `usage: web.mjs --requirements R.json --xref XREF.json --docs NAME=PATH[,NAME=PATH...] --out DIR
               --rfp RFP.txt [--addresses ADDRESSES.json] [--report coverage-report.json] [--markers a|b|c] [--skins DOC=web|legal|plain,...] [--mount NAME=DIR,...] [--pdf [--chrome PATH]] [--labels LABELS.json] [--defs PATH,...] [--theme THEME.css] [--serve [--port 8765] [--host ${LOOPBACK_HOST}]]
Builds a static bidirectional Requirements References site (relative links only; works via file:// and HTTP):
  index.html, matrix.html, rfp.html (continuous), xref/<rfp-id>.html, contracts/<doc>.html (continuous), style.css
RFP and docs render verbatim as one page each; coverage metadata lives only in xref/, matrix.html and index.html.
Docs: Markdown; '# ' = title, '## <address> <title>' = page + clause, '###'+ '<address> <title>' = clause. Optional '{shown}' after the address sets the visible number. '- ' = bullet, fenced blocks = preformatted table.
Styled docs (.html): kept intact; each element with data-address="<address>" (optional data-level, data-shown, data-title) gets id=<anchor>;
  <span data-xref-slot="<address>"></span> marks where its Requirements References marker goes. A slim nav bar is injected.
--skins: per-document starting skin (rfp or a doc NAME); defaults: rfp=legal, .html docs=web, Markdown docs=legal.
  Every document page carries a Web · Legal · Plain toggle (body class skin-*, saved per document); anchors and markers never change.
--mount: copies a companion static HTML portal DIR unchanged into packages/<name>/ (its relative links keep working)
  and lists it as a card in index.html; documents may link to ../packages/<name>/<page>.html.
--pdf: writes a companion print/sign PDF beside every document page (rfp.pdf, contracts/<doc>.pdf; US Letter, running header,
  Page N of M) and adds an HTML | PDF view toggle, an Open PDF link and a Print button that prints the PDF. Needs Chrome/Chromium.
Web-only content: elements with class web-only show in the web skin only (hidden in legal, plain and print);
  <aside class="web-only"> panels (not nested) are excluded from clause text.
Sub-pages: a styled-doc element with data-subpage="NAME" (optional data-subpage-title) also renders as contracts/<name>.html (prev/next strip, back-link,
  skins, PDF). parent-only / sub-only asides show on one side; .web-hide text hides in the parent's Web skin only.
Citations: a requirement may list citations: [{section, line, text}] for every other RFP section that states it; rfp.html marks each, xref/matrix link back to each.
--labels: JSON {"requirements": {"RFP-ID": "1-3 word label"}, "clauses": {"DOC:address": "label"}}; a requirement may also carry short_label.
  Markers print each reference ID with its label (ID first, never replaced); clause labels default to the clause or sub-page title, else the enclosing section title (kept only when 3 words or fewer).
--markers: right-side Requirements References marker style: a = [bracket tags], b = margin gutter, c = (parenthetical) (default).
--defs: Markdown/text docs (dirs or files, same as verify.mjs --refs) scanned for Definition References (1:N); writes defs.html (browser: filter by status, group, text)
  and def/<id>.html (canonical definition + every place referenced, deep-linked to the built page and nearest heading anchor). Separate from Requirements References (M:N).
--theme: site skin CSS (local url() assets inlined) written as theme.css and linked last on every page, nav bars included (light only; style.css drops its dark scheme).
--addresses: every listed address must exist in --docs. --report: dashboard numbers (default: computed by prove()).
Checks every generated link (file + anchor) and every per-requirement back-link between rfp, xref, contracts and matrix.
exit: 0 ok, 1 broken links or missing back-links, 2 usage, 3 input error`;

const OPTIONS = {
  requirements: { type: "string" }, xref: { type: "string" }, docs: { type: "string" }, out: { type: "string" },
  addresses: { type: "string" }, markers: { type: "string" }, skins: { type: "string" }, mount: { type: "string" }, report: { type: "string" }, rfp: { type: "string" }, pdf: { type: "boolean" }, labels: { type: "string" }, defs: { type: "string" }, theme: { type: "string" }, chrome: { type: "string" },
  serve: { type: "boolean" }, port: { type: "string" }, host: { type: "string" },
};

function checkAddresses(path, docs) {
  const known = new Map(docs.map((d) => [d.name, d.clauses]));
  const missing = Object.entries(loadJson(path).docs ?? {}).flatMap(([name, v]) =>
    (v.addresses ?? []).filter((addr) => !known.get(name)?.has(addr)).map((addr) => `${name}:${addr}`));
  if (missing.length) die(`addresses not found in --docs: ${missing.slice(0, 20).join(", ")}`, EXIT.INPUT);
}

async function main() {
  const { values } = parseCli(process.argv.slice(2), { help: HELP, options: OPTIONS });
  requireOptions(values, ["requirements", "xref", "docs", "out", "rfp"]);
  const requirementsDoc = loadJson(values.requirements);
  requireRequirements(requirementsDoc);
  const marker = markerStyle(values.markers);
  if (!marker) die("--markers must be a, b or c", EXIT.USAGE);
  const docs = loadDocs(parseDocSpecs(values.docs));
  if (values.addresses) checkAddresses(values.addresses, docs);
  const report = values.report ? loadJson(values.report) : null;
  const rfpText = readOrDie(values.rfp);
  const model = buildModel({ requirementsDoc, xref: loadJson(values.xref), docs, report, rfpText, marker, skins: parseSkins(values.skins), mounts: loadMounts(values.mount), pdf: Boolean(values.pdf), labels: values.labels ? loadJson(values.labels) : {} });
  model.theme = loadTheme(values.theme);
  if (values.defs) model.defs = buildDefs(model, scanRefs(values.defs.split(",").filter(Boolean)), { rfpFile: basename(values.rfp) });
  const written = writeSite(model, values.out);
  if (values.pdf) writePdfs(model, values);
  const check = checkSite(values.out);
  const ok = check.broken.length === 0 && check.missingBack.length === 0;
  console.log(`${ok ? "OK" : "FAIL"} pages=${written.length} links=${check.links} cross_layer=${check.crossLinks} item_links=${check.itemLinks} broken=${check.broken.length} missing_back=${check.missingBack.length}${model.defs ? ` defs=${model.defs.summary.total} defs_ok=${model.defs.summary.ok} defs_dangling=${model.defs.summary.dangling} defs_duplicate=${model.defs.summary.duplicate}` : ""} pass1=${model.report.pass ? "PASS" : "FAIL"}`);
  for (const b of [...check.broken, ...check.missingBack].slice(0, 20)) console.log(`  ${JSON.stringify(b)}`);
  if (!ok) process.exit(EXIT.FAIL);
  if (values.serve) await startServer(values);
}

function writePdfs(model, values) {
  const chrome = findChrome(values.chrome);
  if (!chrome) die("--pdf needs Chrome/Chromium (--chrome PATH)", EXIT.USAGE);
  const results = writeCompanions(values.out, documentPages(model), chrome);
  for (const r of results) console.log(`${r.ok ? "pdf" : "PDF FAIL"} ${r.pdf}`);
  if (results.some((r) => !r.ok)) process.exit(EXIT.FAIL);
}

async function startServer(values) {
  try {
    const host = values.host ?? LOOPBACK_HOST;
    const server = await serve(values.out, { port: Number(values.port ?? 8765), host });
    console.log(`serving at http://${host}:${server.address().port}/ (Ctrl-C stops)`);
  } catch (err) {
    die(err.message, EXIT.USAGE);
  }
}

main();
