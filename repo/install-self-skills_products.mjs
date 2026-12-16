export const PRODUCT_ROOTS = {
  claude: ".claude/skills",
  cursor: ".cursor/skills",
  agents: ".agents/skills",
  grok: ".grok/skills",
};

export function rootsFor(products) {
  if (!products) return Object.values(PRODUCT_ROOTS);
  return products.map((product) => rootOf(product));
}

export function productsIn(lines) {
  for (const line of lines) {
    if (line.startsWith(PRODUCTS_MARK)) return listOf(line.slice(PRODUCTS_MARK.length));
  }
  return null;
}

function rootOf(product) {
  if (!Object.hasOwn(PRODUCT_ROOTS, product)) {
    throw new Error(`install-self-skills: unknown product "${product}"`);
  }
  return PRODUCT_ROOTS[product];
}

function listOf(text) {
  const inner = text.trim().replace(/^\[/, "").replace(/\]$/, "");
  return inner.split(",").map((item) => item.trim().replace(/["']/g, "")).filter(Boolean);
}

const PRODUCTS_MARK = "products:";
