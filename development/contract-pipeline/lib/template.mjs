const PLACEHOLDER = /\{\{\s*([A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*)*)\s*\}\}/g;

export function leafPaths(value, prefix = "") {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [prefix.slice(0, -1)];
  return Object.entries(value).flatMap(([key, child]) => leafPaths(child, `${prefix}${key}.`));
}

export function lookup(table, path) {
  let current = table;
  for (const part of path.split(".")) {
    if (current === null || typeof current !== "object" || Array.isArray(current) || !(part in current)) return { ok: false };
    current = current[part];
  }
  if (current === null || current === undefined || (typeof current === "object" && !Array.isArray(current))) return { ok: false };
  return { ok: true, value: Array.isArray(current) ? current.join(", ") : String(current) };
}

export function renderTemplate(text, table) {
  const missing = new Set();
  const used = new Set();
  const output = text.replace(PLACEHOLDER, (whole, path) => {
    const found = lookup(table, path);
    if (!found.ok) {
      missing.add(path);
      return whole;
    }
    used.add(path);
    return found.value;
  });
  return { output, missing: [...missing].sort(), used };
}
