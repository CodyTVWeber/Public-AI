import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export function runNode(job) {
  return run({ bin: "node", args: [job.script, ...(job.args || [])], cwd: job.cwd });
}

export function runBash(job) {
  return run({ bin: "bash", args: [job.script, ...(job.args || [])], cwd: job.cwd });
}

export function runCmd(job) {
  return run({ bin: job.bin, args: job.args || [], cwd: job.cwd });
}

export function whichBin(name) {
  const ran = spawnSync("sh", ["-c", `command -v ${name}`], { encoding: "utf8" });
  if (ran.status !== 0) return "";
  return ran.stdout.trim();
}

export function packScript(root, rel) {
  const path = join(root, rel);
  return existsSync(path) ? path : "";
}

function run(job) {
  const ran = spawnSync(job.bin, job.args, { cwd: job.cwd, encoding: "utf8" });
  return {
    status: ran.status == null ? 1 : ran.status,
    stdout: ran.stdout || "",
    stderr: ran.stderr || "",
  };
}
