import { pathToFileURL } from "node:url";
import { loadConfig, parseConfig } from "./lib/load-config.mjs";
import { defaultConfig } from "./lib/defaults.mjs";

export function configCheck(root, text) {
  const loaded = text === undefined ? loadConfig(root) : parseConfig(text);
  const defaults = defaultConfig();
  return {
    ok: true,
    config: loaded,
    defaults_applied: appliedDefaults(defaults, loaded),
  };
}

export function formatCheck(result) {
  const lines = ["config ok"];
  for (const row of result.defaults_applied) lines.push(`default ${row}`);
  return `${lines.join("\n")}\n`;
}

function appliedDefaults(defaults, loaded) {
  return Object.keys(defaults).filter((key) => same(defaults[key], loaded[key])).map((key) => key);
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function main(argv) {
  const root = argv[0] || process.cwd();
  try {
    process.stdout.write(formatCheck(configCheck(root)));
    return 0;
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
