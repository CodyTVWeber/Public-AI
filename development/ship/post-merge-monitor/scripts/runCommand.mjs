import { spawn } from "node:child_process";

export function runCommand(input) {
  const command = String(input?.command || "").trim();
  if (!command) throw new Error("command is required");
  const cwd = input.cwd || process.cwd();
  const env = { ...process.env, ...(input.env || {}) };
  const spawnImpl = input.spawnImpl || spawn;
  return new Promise((resolve, reject) => {
    const child = spawnImpl(command, {
      cwd,
      env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks = { out: [], err: [] };
    child.stdout.on("data", (buf) => chunks.out.push(buf));
    child.stderr.on("data", (buf) => chunks.err.push(buf));
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({
        exitCode: code == null ? 1 : Number(code),
        stdout: Buffer.concat(chunks.out).toString("utf8"),
        stderr: Buffer.concat(chunks.err).toString("utf8"),
      });
    });
  });
}
