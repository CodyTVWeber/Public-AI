import { pathToFileURL } from "node:url";
import { loadConfig } from "./lib/load-config.mjs";
import { sealPacket } from "./lib/packet.mjs";
import { assertManifest } from "./lib/manifest.mjs";
import { rollback, appRollback } from "./lib/rollback.mjs";
import { runMonitor } from "./lib/monitor.mjs";
import { rehearse } from "./lib/rehearse.mjs";
import { gitOut } from "./lib/git-run.mjs";
import { join } from "node:path";

export function dispatch(root, command, args) {
  const config = loadConfig(root);
  const commit = gitOut(root, ["rev-parse", "HEAD"]) || "unknown";
  const now = args.find((item) => item.endsWith("Z")) || stamp();
  const job = { root, config, commit, now, env: process.env };
  if (command === "packet") return packetMain(job);
  if (command === "packet-check") return checkMain(job);
  if (command === "rollback") return rollbackMain(job, args);
  if (command === "monitor") return monitorMain(job);
  if (command === "rehearse") return rehearseMain(job);
  process.stderr.write("unknown packet command\n");
  return 2;
}

function packetMain(job) {
  const sealed = sealPacket(job);
  if (!sealed.ok) {
    process.stderr.write(`${sealed.reason}\n`);
    return 1;
  }
  process.stdout.write(`packet ${sealed.dir}\n`);
  return 0;
}

function checkMain(job) {
  try {
    assertManifest(join(job.root, job.config.packet.output_dir));
    process.stdout.write("packet ok\n");
    return 0;
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return 1;
  }
}

function rollbackMain(job, args) {
  const result = rollback({ ...job, execute: args.includes("--execute"), swap: args.includes("--swap") });
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  if (args.includes("--app")) appRollback({ ...job, execute: args.includes("--execute") });
  process.stdout.write(result.plan ? "plan rollback\n" : "rollback ok\n");
  return 0;
}

function monitorMain(job) {
  const result = runMonitor(job.root, job.config);
  if (!result.ok) {
    process.stdout.write("ROLLBACK REQUIRED\n");
    return 1;
  }
  process.stdout.write("monitor ok\n");
  return 0;
}

function rehearseMain(job) {
  const result = rehearse(job);
  if (!result.ok) {
    process.stderr.write(`${result.reason}\n`);
    return 1;
  }
  process.stdout.write("rehearse ok\n");
  return 0;
}

function stamp() {
  return new Date().toISOString().replace(/\.\d+Z$/, "Z");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] || process.cwd();
  process.exit(dispatch(root, process.argv[3], process.argv.slice(4)));
}
