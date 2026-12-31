export function formatReport(findings, options) {
  if (options.json) {
    return `${JSON.stringify(findings, jsonReplacer, 2)}\n`;
  }
  const lines = [];
  pushSection(lines, "Group cycles (error)", findings.cycles.map(formatCycle));
  pushSection(lines, "Upward dependencies (error)", findings.upward.map(formatEdge));
  pushSection(lines, "Single-user shared parts (warn)", findings.singleUser.map(formatSingle));
  pushSection(lines, "Co-used clusters (warn)", findings.clusters.map(formatCluster));
  pushSection(lines, "Loose sprawl (warn)", [formatLoose(findings.loose)]);
  pushSection(lines, "Unused (warn)", findings.unused.map(formatUnused));
  if (findings.lowCohesion.length) {
    pushSection(lines, "Low cohesion feature-groups (warn)", findings.lowCohesion.map(formatCohesion));
  }
  lines.push(summaryLine(findings, options));
  return `${lines.join("\n")}\n`;
}

export function exitCode(findings, options) {
  const hasError = findings.cycles.length > 0 || findings.upward.length > 0;
  const hasWarn =
    findings.singleUser.length > 0 ||
    findings.clusters.length > 0 ||
    findings.unused.length > 0 ||
    findings.lowCohesion.length > 0 ||
    findings.loose.over;
  if (options.advisory && !options.strict) return 0;
  if (hasError) return 1;
  if (options.strict && hasWarn) return 1;
  if (findings.loose.over && options.strict) return 1;
  return 0;
}

function pushSection(lines, title, rows) {
  lines.push(title);
  if (!rows.length || (rows.length === 1 && rows[0] === "")) {
    lines.push("  (none)");
    return;
  }
  for (const row of rows) {
    if (row) lines.push(`  ${row}`);
  }
}

function formatCycle(cycle) {
  const path = cycle.groups.join(" -> ");
  const hops = cycle.hops
    .map((hop) => `${hop.fromFile || hop.from} -${hop.kind}-> ${hop.toFile || hop.to}`)
    .join("; ");
  return `${path} [${hops}]`;
}

function formatEdge(edge) {
  return `${edge.fromFile} (${edge.from}) -${edge.kind}-> ${edge.toFile} (${edge.to})`;
}

function formatSingle(row) {
  return `${row.group} (${row.kind}) used only by ${row.user}`;
}

function formatCluster(row) {
  return `members=${row.members.join(",")} score=${row.score.toFixed(2)} consumers=${row.consumers.join(",") || "-"}`;
}

function formatLoose(loose) {
  return `loose_shared=${loose.count} max=${loose.max}${loose.over ? " OVER" : ""}`;
}

function formatUnused(row) {
  return `${row.group} (${row.kind})`;
}

function formatCohesion(row) {
  return `${row.group} cohesion=${row.score.toFixed(2)} min=${row.min}`;
}

function summaryLine(findings, options) {
  const errors = findings.cycles.length + findings.upward.length;
  const warns =
    findings.singleUser.length +
    findings.clusters.length +
    findings.unused.length +
    findings.lowCohesion.length +
    (findings.loose.over ? 1 : 0);
  const mode = options.advisory ? " advisory" : "";
  const strict = options.strict ? " strict" : "";
  return `summary: errors=${errors} warns=${warns}${mode}${strict}`;
}

function jsonReplacer(_key, value) {
  if (value instanceof Set) return [...value];
  return value;
}
