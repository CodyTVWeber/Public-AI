import { spawnSync } from "node:child_process";

export function fileAgeDays(root, rel, nowMs = Date.now()) {
  const added = firstAddMs(root, rel);
  if (!added) return 0;
  return Math.floor((nowMs - added) / MS_PER_DAY);
}

export function fileChurn(root, rel) {
  const ran = spawnSync("git", ["-C", root, "log", "--oneline", "--", rel], { encoding: "utf8" });
  if (ran.status !== 0) return 0;
  return ran.stdout.split("\n").filter(Boolean).length;
}

function firstAddMs(root, rel) {
  const ran = spawnSync(
    "git",
    ["-C", root, "log", "--diff-filter=A", "--follow", "--format=%at", "--", rel],
    { encoding: "utf8" },
  );
  if (ran.status !== 0) return 0;
  const stamps = ran.stdout.split("\n").map((line) => Number(line.trim())).filter(Boolean);
  if (!stamps.length) return 0;
  return Math.min(...stamps) * MS_PER_SEC;
}

const MS_PER_DAY = 86400000;
const MS_PER_SEC = 1000;
