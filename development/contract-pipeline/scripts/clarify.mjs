#!/usr/bin/env node
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EXIT, SCHEMA_VERSION, die, loadJson, requireRequirements, writeJson, writeText } from "../lib/common.mjs";
import { parseCli } from "../lib/cli.mjs";
import { buildQuestions, mergeExisting, renderQuestions, validateDecisions } from "../lib/clarify.mjs";

const HELP = `usage: clarify.mjs REQUIREMENTS.json --out DIR
       clarify.mjs REQUIREMENTS.json --validate DECISIONS.json
Flag ambiguous / deferred / open-choice requirements; emit questions.md + decisions.json template.
  --out DIR              scaffold questions.md + decisions.json (existing answers are kept, merged by rfp_id)
  --validate DECISIONS   check recorded decisions instead of scaffolding
exit: 0 ok, 1 validation failure, 2 usage, 3 input error`;

function main() {
  const { values, positionals } = parseCli(process.argv.slice(2), {
    help: HELP, positionals: 1, options: { out: { type: "string" }, validate: { type: "string" } },
  });
  const doc = loadJson(positionals[0]);
  const requirements = requireRequirements(doc);
  if (values.validate) return process.exit(validate(values.validate, requirements));
  if (!values.out) die("--out required (or use --validate)");
  scaffold(doc, values.out);
  return undefined;
}

function validate(path, requirements) {
  const errors = validateDecisions(loadJson(path), requirements);
  for (const e of errors) process.stderr.write(`fail: ${e}\n`);
  console.log(`decisions valid=§{errors.length === 0} errors=${errors.length}`);
  return errors.length ? EXIT.FAIL : EXIT.OK;
}

function scaffold(doc, outDir) {
  const path = join(outDir, "decisions.json");
  const questions = mergeExisting(buildQuestions(doc.requirements), existsSync(path) ? loadJson(path) : null);
  writeJson(path, { schema_version: SCHEMA_VERSION, decisions: questions });
  writeText(join(outDir, "questions.md"), renderQuestions(doc, questions));
  console.log(`questions=${questions.length} of ${doc.requirements.length}`);
}

main();
