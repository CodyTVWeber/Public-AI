export function computeMetrics(model, config) {
  const units = [...new Set(model.membership.values())].sort();
  const ca = new Map(units.map((unit) => [unit, 0]));
  const ce = new Map(units.map((unit) => [unit, 0]));
  for (const edge of model.unitEdges) {
    ce.set(edge.from, (ce.get(edge.from) || 0) + 1);
    ca.set(edge.to, (ca.get(edge.to) || 0) + 1);
  }
  const rows = units.map((unit) => rowFor(unit, ca.get(unit) || 0, ce.get(unit) || 0));
  const byUnit = new Map(rows.map((row) => [row.unit, row]));
  return {
    rows: rows.sort(byInstability),
    violations: findViolations(model.unitEdges, byUnit, config.margin),
    hubs: findHubs(rows, config.hub_ca, config.hub_ce),
    cycles: model.cycles,
  };
}

function rowFor(unit, afferent, efferent) {
  const total = afferent + efferent;
  return {
    unit,
    ca: afferent,
    ce: efferent,
    i: total === 0 ? 0 : efferent / total,
  };
}

function findViolations(unitEdges, byUnit, margin) {
  const violations = [];
  for (const edge of unitEdges) {
    const from = byUnit.get(edge.from);
    const to = byUnit.get(edge.to);
    if (!from || !to) continue;
    if (to.i > from.i + margin) {
      violations.push({
        from: edge.from,
        to: edge.to,
        from_i: from.i,
        to_i: to.i,
        example: edge.example,
      });
    }
  }
  return violations.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

function findHubs(rows, hubCa, hubCe) {
  return rows
    .filter((row) => row.ca >= hubCa && row.ce >= hubCe)
    .sort((a, b) => b.ca + b.ce - (a.ca + a.ce) || a.unit.localeCompare(b.unit));
}

function byInstability(a, b) {
  if (b.i !== a.i) return b.i - a.i;
  return a.unit.localeCompare(b.unit);
}
