export function isConfigPath(rel, configPath) {
  return normalize(rel) === normalize(configPath);
}

export function allowedHit(spec) {
  if (inlineAllows(spec.hit, spec.inline)) return true;
  return spec.allows.some((row) => allowRowMatches(row, spec.hit));
}

export function parseInlineAllows(line, marker) {
  if (!marker) return [];
  const found = [];
  const re = new RegExp(marker, "gim");
  let match = re.exec(line);
  while (match) {
    found.push({ rule: match[1], reason: (match[2] || "").trim() });
    match = re.exec(line);
  }
  return found;
}

function inlineAllows(hit, inline) {
  return inline.some((row) => row.rule === hit.ruleId && row.reason);
}

function allowRowMatches(row, hit) {
  if (row.rules?.length && !row.rules.includes(hit.ruleId)) return false;
  if (row.path && !new RegExp(row.path).test(hit.file)) return false;
  if (row.lineIncludes && !hit.line.includes(row.lineIncludes)) return false;
  return Boolean(row.reason);
}

function normalize(path) {
  return String(path || "").replace(/\\/g, "/").replace(/^\.\//, "");
}
