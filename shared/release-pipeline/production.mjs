import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { checkPin } from "./lib/pin-check.mjs";
import { productionDeploy } from "./lib/production-deploy.mjs";
import { gitOut } from "./lib/git-run.mjs";

export function dispatch(root, command, args) {
  if (command === "pin-check") return pinMain(root);
  if (command === "production-deploy") return deployMain(root, args);
  process.stderr.write("unknown production command\n");
  return 2;
}

function pinMain(root) {
  const result = checkPin(root);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write(`pin ${result.commit}\n`);
  return 0;
}

function deployMain(root, args) {
  const config = loadConfig(root);
  const commit = gitOut(root, ["rev-parse", "HEAD"]) || "unknown";
  const now = args.find((item) => item.endsWith("Z")) || stamp();
  const result = productionDeploy({
    root,
    config,
    commit,
    now,
    env: process.env,
    execute: args.includes("--execute"),
    productionRunner: args.includes("--production-runner"),
  });
  return reportDeploy(result);
}

function reportDeploy(result) {
  if (!result.ok) {
    const line = result.reason === "ROLLBACK REQUIRED" ? "ROLLBACK REQUIRED\n" : `${result.reason}\n`;
    process.stderr.write(line);
    if (result.reason === "ROLLBACK REQUIRED") process.stdout.write("ROLLBACK REQUIRED\n");
    return 1;
  }
  if (result.gated) {
    process.stdout.write(`gated ${result.reason}\n`);
    return 0;
  }
  process.stdout.write(result.plan ? "plan production deploy\n" : "production deploy pass\n");
  return 0;
}

function stamp() {
  return new Date().toISOString().replace(/\.\d+Z$/, "Z");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
