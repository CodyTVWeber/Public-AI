import { spawnSync } from "node:child_process";

export function printPdf(path, printer) {
  if (!printer) {
    process.stderr.write("print: missing printer\n");
    process.exit(1);
  }
  const r = spawnSync("lp", ["-d", printer, path], { encoding: "utf8" });
  if (r.status !== 0) {
    process.stderr.write(r.stderr || "print: lp failed\n");
    process.exit(r.status ?? 1);
  }
}
