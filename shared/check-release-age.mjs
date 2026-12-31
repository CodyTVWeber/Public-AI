#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { probeRegistry } from "./supply-chain-registry.mjs";
import { mergeConfig, parseArgs, USAGE } from "./check-release-age_args.mjs";
import { checkAge, defaultGitDiffQuiet, EXIT_FAIL, EXIT_OK } from "./check-release-age_run.mjs";

const EXIT_USAGE = 2;

export async function runReleaseAge(deps) {
  const args = parseArgs(deps.argv);
  if (args.help) {
    deps.stdout.write(`${USAGE}\n`);
    return EXIT_OK;
  }
  if (args.error) {
    deps.stderr.write(`${USAGE}\n`);
    return EXIT_USAGE;
  }
  const cwd = deps.cwd || process.cwd();
  const config = mergeConfig(cwd, args);
  return checkAge({ deps: { ...deps, cwd }, config, args });
}

export function defaultDeps(overrides = {}) {
  return {
    argv: process.argv.slice(2),
    cwd: process.cwd(),
    env: process.env,
    stdout: process.stdout,
    stderr: process.stderr,
    fetchImpl: fetch,
    now: () => Date.now(),
    probe: probeRegistry,
    lockfilesChanged: defaultGitDiffQuiet,
    ...overrides,
  };
}

async function main(argv) {
  const code = await runReleaseAge(defaultDeps({ argv }));
  process.exit(code);
}

const running = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (running) main(process.argv.slice(2));

export { USAGE, EXIT_OK, EXIT_FAIL, EXIT_USAGE };
