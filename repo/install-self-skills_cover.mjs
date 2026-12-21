import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const USER_ROOT = path.join(".claude", "skills");

export function userLevelCovers(home, byName) {
  if (byName.size === 0) return false;
  return [...byName].every(([name, skillDir]) => linksTo(path.join(home, USER_ROOT, name), skillDir));
}

export function userHome() {
  return os.homedir();
}

function linksTo(link, skillDir) {
  try {
    return fs.realpathSync(link) === fs.realpathSync(skillDir);
  } catch (err) {
    return missingLink(err);
  }
}

function missingLink(_err) {
  return false;
}
