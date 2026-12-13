#!/usr/bin/env node
import { join } from "node:path";
import { EXIT, die, loadJson, requireRequirements, writeJson, writeText } from "../lib/common.mjs";
import { parseCli } from "../lib/cli.mjs";
import { checkPlan, renderPlan, scaffoldPlan } from "../lib/plan.mjs";

const HELP = `usage: plan.mjs REQUIREMENTS.json --out DIR [--decisions DECISIONS.json]
       plan.mjs REQUIREMENTS.json --check PLAN.json
Map every atomic requirement ID to a sequenced chunk; fail on unmapped, duplicate or unknown IDs.
  --out DIR          scaffold plan.json + plan.md (1 chunk per top-level section; defer/na decisions go to DEFERRED/NA)
  --decisions FILE   decisions.json (optional)
  --check PLAN       validate an existing (hand-edited) plan.json
exit: 0 ok, 1 mapping failure, 2 usage, 3 input error`;

function main() {
  const { values, positionals } = parseCli(process.argv.slice(2), {
    help: HELP, positionals: 1,
    options: { out: { type: "string" }, decisions: { type: "string" }, check: { type: "string" } },
  });
  const doc = loadJson(positionals[0]);
  const requirements = requireRequirements(doc);
  const plan = values.check ? loadJson(values.check) : scaffold(doc, values);
  const errors = checkPlan(plan, requirements);
  for (const e of errors) process.stderr.write(`fail: ${e}\n`);
  const unmapped = errors.filter((e) => e.endsWith(" unmapped")).length;
  console.log(`chunks=${plan.chunks.length} mapped=${requirements.length - unmapped}/${requirements.length} errors=${errors.length}`);
  process.exit(errors.length ? EXIT.FAIL : EXIT.OK);
}

function scaffold(doc, values) {
  if (!values.out) die("--out required (or use --check)");
  const plan = scaffoldPlan(doc, values.decisions ? loadJson(values.decisions) : null);
  writeJson(join(values.out, "plan.json"), plan);
  writeText(join(values.out, "plan.md"), renderPlan(plan, doc.requirements));
  return plan;
}

main();
