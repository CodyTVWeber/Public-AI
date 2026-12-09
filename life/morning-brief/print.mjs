import { spawnSync } from "node:child_process";

export function printPdf(path, printer) {
  if (!printer) {
    process.stderr.write("print: missing printer\n");
    process.exit(1);
  }
  const r = spawnSync("lp", ["-d", printer, path], { encoding: "utf8", timeout: LP_MS });
  if (timedOut(r)) {
    process.stderr.write("print: lp timed out\n");
    process.exit(1);
  }
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "print: lp failed\n");
    process.exit(r.status ?? 1);
  }
}

function timedOut(r) {
  return r.error?.code === "ETIMEDOUT" || r.signal === "SIGTERM";
}

const LP_MS = 15000;
