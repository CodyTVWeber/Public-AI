#!/usr/bin/env node
import { parseFileArgs, readJson } from "./outcome-billing_lib.mjs";

const USAGE = [
  "Usage: node outcome-billing_grade.mjs --file <json>",
  "JSON: { domains: [{ id, gap: covered|partial|absent }] }",
  "Prints each domain score and score_total. Same input, same output.",
  "",
].join("\n");

function main() {
  const args = parseFileArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(USAGE);
    return;
  }
  process.stdout.write(JSON.stringify(gradeDomains(readJson(args.file).domains), null, 2) + "\n");
}

function gradeDomains(domains) {
  if (!Array.isArray(domains) || domains.length === 0) fail("domains must be a non-empty list", EXIT_REJECT);
  const rows = domains.map((domain, index) => gradeOne(domain, domains.slice(0, index)));
  return { domains: rows, score_total: scoreTotal(rows) };
}

function gradeOne(domain, prior) {
  const id = domainId(domain);
  if (prior.some((row) => row && row.id === id)) fail("duplicate domain id: " + id, EXIT_REJECT);
  if (!Object.hasOwn(SCORES, domain.gap)) fail("unknown gap: " + String(domain.gap), EXIT_REJECT);
  return { id, gap: domain.gap, score: SCORES[domain.gap] };
}

function domainId(domain) {
  if (!domain || typeof domain.id !== "string" || domain.id.trim() === "") fail("domain id is required", EXIT_REJECT);
  return domain.id;
}

function scoreTotal(rows) {
  return rows.reduce((sum, row) => sum + row.score, 0);
}

function fail(message, code) {
  process.stderr.write(message + "\n");
  process.exit(code);
}

const SCORES = { covered: 0, partial: 1, absent: 2 };
const EXIT_REJECT = 1;

main();
