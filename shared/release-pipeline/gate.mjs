import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { decideGate } from "./lib/gate.mjs";
import { auditBypass } from "./lib/bypass-audit.mjs";
import { gitOut } from "./lib/git-run.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  const now = args.find((item) => item.endsWith("Z")) || new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (command === "gate") {
    decideGate({ root, config, commit, now, env: process.env });
    return 0;
  }
  if (command === "bypass-audit") return auditMain({ root, config, env: process.env });
  process.stderr.write("unknown gate command\n");
  return 2;
}

function auditMain(job) {
  const result = auditBypass(job);
  process.stdout.write(`committed ${result.committed || "missing"}\n`);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
