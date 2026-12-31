import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { idleDecision, runReport } from "./lib/pre-deploy-report.mjs";
import { gitOut } from "./lib/git-run.mjs";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  const commit = gitOut(root, ["rev-parse", "HEAD"]) || "unknown";
  const now = args.find((item) => item.endsWith("Z")) || stamp();
  if (command === "pre-deploy-report") return reportMain({ root, config, commit, now });
  if (command === "auto-deploy") return autoMain({ root, config, commit, now, args });
  process.stderr.write("unknown report command\n");
  return 2;
}

function reportMain(job) {
  const result = runReport(job);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write(result.path ? `report ${result.path}\n` : "report skipped\n");
  return 0;
}

function autoMain(job) {
  const reported = runReport(job);
  if (!reported.ok) {
    process.stderr.write(`${reported.reason}\n`);
    return 1;
  }
  const gate = { decision: job.args.includes("deploy") ? "deploy" : "gated" };
  const idle = idleDecision({ config: job.config, gate, report: reported.report });
  process.stdout.write(`auto=${idle.auto} reason=${idle.reason}\n`);
  return 0;
}

function stamp() {
  return new Date().toISOString().replace(/\.\d+Z$/, "Z");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
