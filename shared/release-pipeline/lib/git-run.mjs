import { spawnSync } from "node:child_process";

export function git(root, args) {
  return spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
}

export function gitOut(root, args) {
  const ran = git(root, args);
  if (ran.status !== 0) return "";
  return (ran.stdout || "").trim();
}
