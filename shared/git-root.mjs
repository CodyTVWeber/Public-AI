import { spawnSync } from "node:child_process";

export function gitRoot(cwd = process.cwd()) {
  const ran = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (ran.status !== 0) return "";
  return ran.stdout.trim();
}
