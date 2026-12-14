import fs from "node:fs";
import path from "node:path";

const MARKER = path.join("repo", "install-self-skills.mjs");

export function inFormerPack(dest, pack) {
  const target = path.resolve(path.dirname(dest), fs.readlinkSync(dest));
  const owner = markerOwner(path.dirname(target));
  return owner !== "" && real(owner) !== real(pack);
}

function markerOwner(start) {
  for (let dir = start; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, MARKER))) return dir;
    if (dir === path.dirname(dir)) return "";
  }
}

function real(dir) {
  try {
    return fs.realpathSync(dir);
  } catch {
    return dir;
  }
}
