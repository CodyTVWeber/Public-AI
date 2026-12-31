const EXIT_OK = 0;
const EXIT_FAIL = 1;

export function formatReport(report, options) {
  if (options.json) return `${JSON.stringify(jsonBody(report), null, 2)}\n`;
  return textBody(report);
}

export function exitCode(report, options) {
  if (report.cycles.length) return EXIT_FAIL;
  if (options.strict && report.violations.length) return EXIT_FAIL;
  return EXIT_OK;
}

function jsonBody(report) {
  return {
    units: report.rows.map((row) => ({
      unit: row.unit,
      ca: row.ca,
      ce: row.ce,
      i: row.i,
      hub: report.hubs.some((hub) => hub.unit === row.unit),
    })),
    violations: report.violations.map(formatViolation),
    cycles: report.cycles,
    hubs: report.hubs.map((hub) => hub.unit),
  };
}

function textBody(report) {
  const lines = ["unit\tCa\tCe\tI\tflags"];
  const hubSet = new Set(report.hubs.map((hub) => hub.unit));
  for (const row of report.rows) {
    const flags = [];
    if (hubSet.has(row.unit)) flags.push("hub");
    lines.push(`${row.unit}\t${row.ca}\t${row.ce}\t${fmtI(row.i)}\t${flags.join(",")}`);
  }
  lines.push("");
  lines.push(`violations: ${report.violations.length}`);
  for (const item of report.violations) {
    lines.push(violationLine(item));
  }
  lines.push(`cycles: ${report.cycles.length}`);
  for (const cycle of report.cycles) lines.push(cycle.join(" -> "));
  lines.push(`hubs: ${report.hubs.length}`);
  for (const hub of report.hubs) lines.push(`${hub.unit} Ca=${hub.ca} Ce=${hub.ce}`);
  return `${lines.join("\n")}\n`;
}

function formatViolation(item) {
  return {
    from: item.from,
    to: item.to,
    from_i: item.from_i,
    to_i: item.to_i,
    example: examplePath(item.example),
  };
}

function violationLine(item) {
  const example = examplePath(item.example);
  return `${item.from} (I=${fmtI(item.from_i)}) -> ${item.to} (I=${fmtI(item.to_i)}) example ${example}`;
}

function examplePath(example) {
  if (!example) return "";
  return `${example.from} -> ${example.to}`;
}

const I_DIGITS = 3;

function fmtI(value) {
  return value.toFixed(I_DIGITS);
}

export { EXIT_OK, EXIT_FAIL };
