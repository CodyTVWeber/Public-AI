import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const PLAYWRIGHT_HINT = [
  "ui-capture: Playwright not found from the project, this script, or the npx cache.",
  "Install it in the project under test, then rerun from that project:",
  "  npm install --save-dev playwright",
  "  npx playwright install chromium",
].join("\n");

const PLAYWRIGHT_NAMES = ["playwright", "@playwright/test"];
const AXE_SCRIPT = "axe-core/axe.min.js";

export async function loadPlaywright(scriptDir) {
  const found = resolveFirst(PLAYWRIGHT_NAMES, searchRoots(scriptDir));
  if (!found) return null;
  const loaded = await import(pathToFileURL(found).href);
  return loaded.chromium ? loaded : loaded.default;
}

export function resolveAxe(scriptDir) {
  return resolveFirst([AXE_SCRIPT], searchRoots(scriptDir));
}

function searchRoots(scriptDir) {
  return [process.cwd(), scriptDir, ...npxCacheDirs()].map((dir) => path.join(dir, "package.json"));
}

function npxCacheDirs() {
  const cache = path.join(os.homedir(), ".npm", "_npx");
  try {
    return readdirSync(cache).map((entry) => path.join(cache, entry));
  } catch {
    return [];
  }
}

function resolveFirst(names, roots) {
  for (const root of roots) {
    for (const name of names) {
      const found = tryResolve(root, name);
      if (found) return found;
    }
  }
  return null;
}

function tryResolve(root, name) {
  try {
    return createRequire(root).resolve(name);
  } catch {
    return null;
  }
}
