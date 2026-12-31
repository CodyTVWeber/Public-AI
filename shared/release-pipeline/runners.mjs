import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { auditRunners, formatRunners } from "./lib/runner-audit.mjs";

export function dispatch(root, command) {
  if (command !== "runner-audit") {
    process.stderr.write("unknown runner command\n");
    return 2;
  }
  const config = loadConfig(root);
  const result = auditRunners({ root, config });
  if (result.runners) process.stdout.write(`${formatRunners(result.runners)}\n`);
  for (const note of result.notes || []) process.stdout.write(`${note}\n`);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write("runner-audit ok\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3]));
}
