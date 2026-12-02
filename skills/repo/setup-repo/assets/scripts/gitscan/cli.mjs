import { readFileSync } from "node:fs";
import { UNPARSED } from "./tags.mjs";
import { coarseFallback, commandTags } from "./scanner.mjs";

function parseArgs(argv) {
  const options = { cwd: null, unparsed: false, command: null };
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === "--cwd") options.cwd = argv[++index] ?? null;
    else if (argv[index] === "--unparsed") options.unparsed = true;
    else options.command = argv[index];
  }
  return options;
}

export function main(argv) {
  const options = parseArgs(argv);
  const command = options.command ?? readFileSync(0, "utf8");
  const found = commandTags(command, options.cwd);
  if (options.unparsed) found.add(UNPARSED);
  coarseFallback(command, found);
  const lines = [...found].sort().map((tag) => tag + "\n").join("");
  process.stdout.write(lines);
  return 0;
}
