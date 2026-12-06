export function buildClusters(opportunities, min) {
  const groups = groupBy(opportunities, (row) => row.fingerprint);
  return { clusters: [...groups.values()].map((items) => clusterOf(items, min)) };
}

function groupBy(rows, keyFn) {
  const map = new Map();
  for (const row of rows) {
    const key = keyFn(row);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}

function clusterOf(items, min) {
  const fingerprint = items[0].fingerprint;
  const kinds = uniq(items.map((row) => row.kind));
  const sources = uniq(items.map((row) => row.source));
  const count = items.length;
  return {
    fingerprint,
    count,
    kinds,
    sources,
    ids: items.map((row) => row.id),
    proposal: count >= min ? proposalFor(kinds, fingerprint) : null,
  };
}

function proposalFor(kinds, fingerprint) {
  return { target: 'public-ai-files', hint: `${kinds.join(',')}: ${fingerprint}` };
}

function uniq(values) {
  return [...new Set(values)].sort();
}