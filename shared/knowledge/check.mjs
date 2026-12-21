#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { createKinds } from "./kinds.mjs";
import { provenanceViolations } from "./provenance.mjs";
import { checkSite, layerByFirstSegment } from "./site-check.mjs";

const USAGE = `Usage: check.mjs nodes <model.json>
       check.mjs provenance <model.json>
       check.mjs links <site-dir> [--layers a,b,c]
nodes  model.json: {"kinds": {"<kind>": {"title": "...", "cardinality": "1:1|1:N|M:N"}},
                    "nodes": {"<kind>": [{"id": "...", "anchors": [...], "members": [...], "needsUse": true}]}}
       Prints one line per node: <kind> | <id> | <status>. Status is OK, DANGLING, or DUPLICATE.
provenance  model.json: {"facts": [{"id": "...", "by": "fast|standard|smart", "verifiedBy": "..."}]}. Both fields optional; a fact by fast needs
       verifiedBy from a higher tier, and any verifiedBy must sit above by. Prints one violation per line.
links  Checks every href in *.html under site-dir (file and anchor exist). With --layers, a link
       between two layers (first path segment) needs a link back.
Exit: 0 clean, 1 findings, 2 usage, 3 bad input`;

const fail = (code, message) => { console.error(message); process.exit(code); };
const [mode, target, ...rest] = process.argv.slice(2);
if (mode === "-h" || mode === "--help") { console.log(USAGE); process.exit(0); }

function checkNodes(path) {
  let model;
  try { model = JSON.parse(readFileSync(path, "utf8")); } catch (e) { fail(3, "bad input " + path + ": " + e.message); }
  const kinds = createKinds();
  try {
    for (const [name, spec] of Object.entries(model.kinds ?? {})) kinds.define(name, spec);
    const rows = Object.entries(model.nodes ?? {}).flatMap(([name, nodes]) => kinds.check(name, nodes).map((r) => ({ name, ...r })));
    for (const r of rows) console.log([r.name, r.id, r.status].join(" | "));
    process.exit(rows.some((r) => r.status !== "OK") ? 1 : 0);
  } catch (e) { fail(3, "bad input " + path + ": " + e.message); }
}

function checkProvenance(path) {
  let model;
  try { model = JSON.parse(readFileSync(path, "utf8")); } catch (e) { fail(3, "bad input " + path + ": " + e.message); }
  const rows = provenanceViolations(model.facts ?? []);
  for (const r of rows) console.log(r);
  process.exit(rows.length ? 1 : 0);
}

function checkLinks(dir, args) {
  const at = args.indexOf("--layers");
  const layers = at >= 0 ? (args[at + 1] ?? "").split(",").filter(Boolean) : [];
  const report = checkSite(dir, { layerOf: layerByFirstSegment(layers) });
  for (const b of report.broken) console.log("broken | " + b.from + " | " + b.href + " | " + b.reason);
  for (const m of report.missingBack) console.log("missing-back | " + m.from + " | " + m.to);
  process.exit(report.broken.length + report.missingBack.length ? 1 : 0);
}

if (mode === "nodes" && target) checkNodes(target);
else if (mode === "provenance" && target) checkProvenance(target);
else if (mode === "links" && target) checkLinks(target, rest);
else fail(2, USAGE);
