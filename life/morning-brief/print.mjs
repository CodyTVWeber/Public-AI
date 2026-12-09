import { spawnSync } from "node:child_process";
import { resolveConfig } from "./config-resolve.mjs";

export function printPdf(path, config) {
  const resolved = resolveConfig(config);
  if (!resolved.printer) {
    process.stderr.write("print: missing printer\n");
    process.exit(1);
  }
  const r = spawnSync("lp", lpArgv(resolved, path), {
    encoding: "utf8",
    timeout: LP_MS,
  });
  if (timedOut(r)) {
    process.stderr.write("print: lp timed out\n");
    process.exit(1);
  }
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "print: lp failed\n");
    process.exit(r.status ?? 1);
  }
}

export function lpArgv(resolved, path) {
  const flags = stringList(resolved?.lp_options).flatMap((opt) => ["-o", opt]);
  return ["-d", resolved.printer, ...flags, path];
}

function timedOut(r) {
  return r.error?.code === "ETIMEDOUT" || r.signal === "SIGTERM";
}

function stringList(value) {
  return Array.isArray(value) ? value.map(String).filter((item) => item.length > 0) : [];
}

const LP_MS = 15000;
