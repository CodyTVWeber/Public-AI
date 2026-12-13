#!/usr/bin/env node
import { parseFileArgs, readJson } from "./outcome-billing_lib.mjs";

const USAGE = [
  "Usage: node outcome-billing_gate.mjs --file <json>",
  'JSON: { contract_formed: true, status: "agreed", fixed_bill_usd: <number> }',
  "Exit 0 opens delivery. Exit 1 keeps request shut. status estimated does not open.",
  "",
].join("\n");

function main() {
  const args = parseFileArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  const decision = decide(readJson(args.file));
  if (decision.reason) {
    process.stderr.write(decision.reason + "\n");
    process.exit(EXIT_SHUT);
  }
  process.stdout.write(JSON.stringify(decision, null, 2) + "\n");
}

function decide(input) {
  if (!input || input.contract_formed !== true) return shut("contract is not formed");
  if (input.status !== STATUS_AGREED) return shut("status is not agreed");
  if (!priced(input.fixed_bill_usd)) return shut("fixed_bill_usd is missing");
  return { open: true, fixed_bill_usd: input.fixed_bill_usd, status: input.status };
}

function priced(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function shut(reason) {
  return { reason };
}

const STATUS_AGREED = "agreed";
const EXIT_SHUT = 1;

main();
