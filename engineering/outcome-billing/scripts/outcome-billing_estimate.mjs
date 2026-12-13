#!/usr/bin/env node
import { parseFileArgs, readJson } from "./outcome-billing_lib.mjs";

const USAGE = [
  "Usage: node outcome-billing_estimate.mjs --file <json>",
  "JSON: { human_hours, rework_allowance_hours, loaded_hourly_usd, margin, ai_infra_usd }",
  "fixed_bill_usd = (human_hours + rework_allowance_hours) * loaded_hourly_usd * (1 + margin) + ai_infra_usd",
  "status is estimated. Model generation minutes are not an input.",
  "",
].join("\n");

function main() {
  const args = parseFileArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  process.stdout.write(JSON.stringify(estimate(readJson(args.file)), null, 2) + "\n");
}

function estimate(input) {
  const human = roundCents(floor(input));
  const infra = roundCents(requireNumber(input, "ai_infra_usd"));
  return {
    human_judgment_usd: human,
    ai_infra_usd: infra,
    fixed_bill_usd: roundCents(human + infra),
    status: STATUS_ESTIMATED,
  };
}

function floor(input) {
  const hours = requireNumber(input, "human_hours") + requireNumber(input, "rework_allowance_hours");
  const rate = requireNumber(input, "loaded_hourly_usd");
  return hours * rate * (1 + requireNumber(input, "margin"));
}

function requireNumber(input, label) {
  const value = input ? input[label] : undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    fail(label + " must be a non-negative number", EXIT_REJECT);
  }
  return value;
}

function roundCents(amount) {
  return Math.round(amount * CENTS_PER_DOLLAR) / CENTS_PER_DOLLAR;
}

function fail(message, code) {
  process.stderr.write(message + "\n");
  process.exit(code);
}

const STATUS_ESTIMATED = "estimated";
const CENTS_PER_DOLLAR = 100;
const EXIT_REJECT = 1;

main();
