import fs from "node:fs";
import path from "node:path";

export const CREATE = "create";
export const REPLACE = "replace";
export const REMOVE = "remove";
export const SAME = "same";
export const CONFLICT = "conflict";
export const KEPT = "kept";

export function linkTarget(linkDir, skillDir) {
  return path.relative(linkDir, skillDir).split(path.sep).join("/");
}

export function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch (err) {
    return falseOnMissing(err);
  }
}

export function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch (err) {
    return falseOnMissing(err);
  }
}

export function lexists(file) {
  try {
    fs.lstatSync(file);
    return true;
  } catch (err) {
    return falseOnMissing(err);
  }
}

function falseOnMissing(_err) {
  return false;
}
