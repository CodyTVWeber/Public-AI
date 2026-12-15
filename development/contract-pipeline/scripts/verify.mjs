#!/usr/bin/env node
import { join } from "node:path";
import { parseArgs } from "node:util";
import { EXIT, die, loadJson, requireRequirements, writeJson, writeText } from "../lib/common.mjs";
import { exitWithHelp, parseCli, requireOptions } from "../lib/cli.mjs";
import { buildReport, knownAddresses, prove, renderCoverage } from "../lib/prove.mjs";
import { formatRow } from "../../../shared/knowledge/definitions.mjs";
import { scanRefs } from "../lib/refs.mjs";
import { relationType, requirementNodes, summarizeRelation } from "../lib/relations.mjs";

const HELP = `usage: verify.mjs REQUIREMENTS.json XREF.json --out DIR [--addresses ADDRESSES.json]
Proof pass: every atomic requirement needs >=1 link with commentary, or a waiver with rationale.
  --out DIR          writes coverage-report.json + coverage-report.md
  --addresses FILE   addresses.json {"docs": {"<DOC>": {"addresses": ["<addr>", ...]}}}; enables dangling-address check
checks: unlinked (orphans) | empty commentary | dangling rfp_id | dangling address | stale rfp_hash | structural
Requirements References (many-to-many, M:N): coverage-report.json also carries relations.requirements (nodes, ok, dangling, multi_member, multi_anchor).
exit:   0 all checks pass, 1 any failure, 2 usage, 3 input error

reference check: verify.mjs --refs PATH... [--all] [--summary]
Read-only scan of Markdown/text docs (a directory contributes its top-level .md/.txt files except SOURCES.*).
Checks every inline reference ID (labels such as letter+number IDs, chunk IDs, section and exhibit/schedule
item references) against its definition (heading address, list definition, table row label, numbered item).
Definition References (one-to-many, 1:N: one canonical definition, many references).
Rows: reference ID | used-in (file section) | defined-in (file section) | OK|DANGLING|DUPLICATE
DANGLING = used but never defined, or defined but never used (label IDs only).
DUPLICATE = more than one canonical definition (heading address or list definition) for the same ID.
Default prints only non-OK rows and nothing when clean; --all prints every row; --summary prints counts on stderr.
exit:   0 no dangling or duplicate reference, 1 any dangling or duplicate reference, 2 usage, 3 input error`;

function refsMain(argv) {
  const { values, positionals } = parseArgs({
    args: argv, allowPositionals: true,
    options: { refs: { type: "boolean" }, all: { type: "boolean" }, summary: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) exitWithHelp(HELP);
  if (!positionals.length) die("--refs needs at least one docs path", EXIT.USAGE);
  let result;
  try {
    result = scanRefs(positionals);
  } catch (err) {
    die(`cannot read docs: ${err.message}`, EXIT.INPUT);
  }
  const dangling = result.rows.filter((r) => r.status !== "OK");
  const shown = values.all ? result.rows : dangling;
  if (shown.length) process.stdout.write(shown.map(formatRow).join("\n") + "\n");
  if (values.summary) {
    const duplicate = dangling.filter((r) => r.status === "DUPLICATE").length;
    process.stderr.write(`type=definitions cardinality=${relationType("definitions").cardinality} files=${result.files.length} references=${result.rows.length} ok=${result.rows.length - dangling.length} dangling=${dangling.length - duplicate} duplicate=${duplicate}\n`);
  }
  process.exit(dangling.length ? EXIT.FAIL : EXIT.OK);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--refs")) return refsMain(argv);
  const { values, positionals } = parseCli(argv, {
    help: HELP, positionals: 2, options: { out: { type: "string" }, addresses: { type: "string" } },
  });
  requireOptions(values, ["out"]);
  const requirements = requireRequirements(loadJson(positionals[0]));
  const xref = loadJson(positionals[1]);
  const addresses = knownAddresses(values.addresses ? loadJson(values.addresses) : null);
  const proof = prove(requirements, xref, addresses);
  const report = buildReport({ requirements, xref, proof, addressCheck: addresses !== null });
  report.relations = { requirements: summarizeRelation("requirements", requirementNodes(requirements, xref)) };
  writeJson(join(values.out, "coverage-report.json"), report);
  writeText(join(values.out, "coverage-report.md"), renderCoverage(report));
  const s = report.summary;
  console.log(`${report.pass ? "PASS" : "FAIL"} requirements=${requirements.length} by_status=${JSON.stringify(s.by_status)} failures=${JSON.stringify(s.failures)}`);
  process.exit(report.pass ? EXIT.OK : EXIT.FAIL);
}

main();
