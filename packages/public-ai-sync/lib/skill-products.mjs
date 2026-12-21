import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SyncError } from "./errors.mjs";

export const PRODUCT_ROOTS = {
  claude: ".claude/skills",
  cursor: ".cursor/skills",
  agents: ".agents/skills",
  grok: ".grok/skills",
};

export function rootsOfSkill(dir) {
  const products = productsIn(frontLines(join(dir, SKILL_FILE)));
  if (!products) return Object.values(PRODUCT_ROOTS);
  return products.map((product) => rootOf(product));
}

function rootOf(product) {
  if (!Object.hasOwn(PRODUCT_ROOTS, product)) {
    throw new SyncError(`public-ai-sync: unknown product "${product}"`);
  }
  return PRODUCT_ROOTS[product];
}

function productsIn(lines) {
  for (const line of lines) {
    if (line.startsWith(PRODUCTS_MARK)) return listOf(line.slice(PRODUCTS_MARK.length));
  }
  return null;
}

function listOf(text) {
  const inner = text.trim().replace(/^\[/, "").replace(/\]$/, "");
  return inner.split(",").map((item) => item.trim().replace(/["']/g, "")).filter(Boolean);
}

function frontLines(file) {
  const lines = readFileSync(file, "utf8").split("\n");
  if (lines[0] !== FENCE) return [];
  const end = lines.indexOf(FENCE, 1);
  return end < 0 ? [] : lines.slice(1, end);
}

const SKILL_FILE = "SKILL.md";
const PRODUCTS_MARK = "products:";
const FENCE = "---";
