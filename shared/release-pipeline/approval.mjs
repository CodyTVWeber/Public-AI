import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { findApproval, validateRecord } from "./lib/approval.mjs";
import { gitOut } from "./lib/git-run.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  const commit = gitOut(root, ["rev-parse", "HEAD"]);
  const now = args.find((item) => item.endsWith("Z")) || "";
  if (command === "approval-check") return checkMain({ root, config, commit, now, path: args[0] });
  process.stderr.write("unknown approval command\n");
  return 2;
}

function checkMain(job) {
  const result = job.path && job.path.endsWith(".record")
    ? validateRecord(job)
    : findApproval(job);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write("approval ok\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
