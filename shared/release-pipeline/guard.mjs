import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { guardExecute } from "./lib/exec-guard.mjs";
import { checkCommission } from "./lib/commission.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  if (command === "exec-guard") return guardMain({ config, env: process.env, args });
  if (command === "commission") return commissionMain({ root, config, args });
  process.stderr.write("unknown guard command\n");
  return 2;
}

function guardMain(job) {
  const result = guardExecute({
    config: job.config,
    env: job.env,
    productionRunner: job.args.includes("--production-runner"),
    outsideWindow: job.args.includes("--outside-window"),
  });
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write("guard ok\n");
  return 0;
}

function commissionMain(job) {
  const unit = job.args.find((item) => !item.startsWith("--")) || "";
  const result = checkCommission({
    root: job.root,
    config: job.config,
    unit,
    apply: job.args.includes("--apply"),
  });
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write(result.changed ? "commission applied\n" : "commission ok\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
