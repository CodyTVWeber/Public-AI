#!/usr/bin/env node
import { failUsage, parseArgs, usageText } from "./ai-health_args.mjs";
import { gitRoot } from "./ai-health_fs.mjs";
import { runHealth } from "./ai-health_run.mjs";
import { EXIT_OK } from "./ai-health_const.mjs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.error) failUsage();
  if (args.help) {
    process.stdout.write(`${usageText()}\n`);
    process.exit(EXIT_OK);
  }
  args.root = args.root || gitRoot() || process.cwd();
  const { report, code } = await runHealth(args);
  if (args.sweep && report.summary) process.stderr.write(`${report.summary}\n`);
  process.stdout.write(`${JSON.stringify(report)}\n`);
  process.exit(code);
}

main();
