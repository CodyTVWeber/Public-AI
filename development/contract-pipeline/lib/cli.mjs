import { parseArgs } from "node:util";
import { EXIT, die } from "./common.mjs";

export function parseCli(argv, { help, options = {}, positionals = 0 }) {
  const parsed = parseOrUsage(argv, { help: { type: "boolean", short: "h" }, ...options });
  if (parsed.values.help) exitWithHelp(help);
  if (parsed.positionals.length !== positionals) die(`expected ${positionals} positional argument(s)\n${help.split("\n")[0]}`, EXIT.USAGE);
  return parsed;
}

export function requireOptions(values, names) {
  for (const name of names) if (!values[name]) die(`--${name} required`, EXIT.USAGE);
}

export function exitWithHelp(help) {
  process.stdout.write(help + "\n");
  process.exit(EXIT.OK);
}

function parseOrUsage(argv, options) {
  try {
    return parseArgs({ args: argv, options, allowPositionals: true, strict: true });
  } catch (err) {
    return die(err.message, EXIT.USAGE);
  }
}
