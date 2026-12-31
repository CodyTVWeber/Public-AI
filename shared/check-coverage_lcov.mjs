const SF_PREFIX_LEN = 3;
const DA_PREFIX_LEN = 3;
const BRDA_PREFIX_LEN = 5;
const PCT_SCALE = 10000;
const PCT_BASE = 100;

export function parseLcov(text) {
  const files = new Map();
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    current = ingestLcovLine({ files, current, line: raw.trim() });
  }
  return files;
}

export function pct(hit, found) {
  if (!found) return PCT_BASE;
  return Math.round((PCT_SCALE * hit) / found) / PCT_BASE;
}

export function matchLcovEntry(ctx) {
  const rel = ctx.rel.split("\\").join("/");
  const base = ctx.base;
  for (const [key, value] of ctx.files) {
    const norm = key.split("\\").join("/");
    if (norm === rel || norm.endsWith("/" + rel)) return value;
    if (norm === ctx.abs || norm.endsWith("/" + base)) return value;
  }
  return null;
}

function ingestLcovLine(ctx) {
  if (ctx.line.startsWith("SF:")) {
    const next = emptyLcovFile(ctx.line.slice(SF_PREFIX_LEN));
    ctx.files.set(next.path, next);
    return next;
  }
  if (!ctx.current) return ctx.current;
  applyLcovMetric(ctx.current, ctx.line);
  return ctx.current;
}

function emptyLcovFile(path) {
  return {
    path,
    linesHit: 0,
    linesFound: 0,
    branchesHit: 0,
    branchesFound: 0,
    uncoveredLines: [],
    uncoveredBranches: [],
  };
}

function applyLcovMetric(current, line) {
  if (line.startsWith("DA:")) {
    applyDa(current, line.slice(DA_PREFIX_LEN));
    return;
  }
  if (line.startsWith("BRDA:")) applyBrda(current, line.slice(BRDA_PREFIX_LEN));
}

function applyDa(current, body) {
  const [num, hits] = body.split(",").map(Number);
  current.linesFound += 1;
  if (hits > 0) current.linesHit += 1;
  else current.uncoveredLines.push(num);
}

function applyBrda(current, body) {
  const parts = body.split(",");
  const hits = parts[3] === "-" ? 0 : Number(parts[3]);
  current.branchesFound += 1;
  if (hits > 0) current.branchesHit += 1;
  else current.uncoveredBranches.push({ line: Number(parts[0]), index: Number(parts[2]) });
}
