import { ConfigError, loadConfig, skipReason } from "../../settings.mjs";
import { HookSession, readPayload } from "./hooks.mjs";

const USAGE_ERROR = 2;
const USAGE = "usage: adapters/claude/code-quality-check.sh --hook | --stop-hook (hook JSON on stdin)\n";

function loadOrNull(env) {
  try {
    return loadConfig(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    process.stderr.write(`code-quality-check.sh: error: ${error.message}\n`);
    return null;
  }
}

export function main(argv, env = process.env) {
  const mode = argv[0];
  if (argv.length !== 1 || !["--hook", "--stop-hook"].includes(mode)) {
    process.stderr.write(USAGE);
    return USAGE_ERROR;
  }
  const reason = skipReason(env);
  if (reason) {
    process.stderr.write(`clean-code: skipped (${reason}=1)\n`);
    return 0;
  }
  const config = loadOrNull(env);
  if (config === null) return USAGE_ERROR;
  const session = new HookSession(config, process.stdout, process.stderr);
  const payload = readPayload();
  return mode === "--hook" ? session.postToolUse(payload) : session.stop(payload);
}

process.exitCode = main(process.argv.slice(2));
