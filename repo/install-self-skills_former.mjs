import fs from "node:fs";
import path from "node:path";

const MARKER = path.join("repo", "install-self-skills.mjs");

export function ownedByPack(dest, pack) {
  return pointsAtPack(dest, pack) || inFormerPack(dest, pack);
}

function pointsAtPack(dest, pack) {
  const abs = realParent(path.resolve(path.dirname(dest), fs.readlinkSync(dest)));
  const rel = path.relative(pack, abs);
  if (rel === "") return true;
  return !rel.startsWith("..") && !path.isAbsolute(rel);
}

function realParent(abs) {
  try {
    return path.join(fs.realpathSync(path.dirname(abs)), path.basename(abs));
  } catch {
    return abs;
  }
}

function inFormerPack(dest, pack) {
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
