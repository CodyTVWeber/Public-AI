export const DEFAULT_LINES = 80;
export const DEFAULT_BRANCHES = 80;

const TEST_RUNNER = {
  js: "node --test --experimental-test-coverage",
  sh: "bash <colocated>.test.sh",
  layout: "colocated: <name>.test.mjs|.test.sh beside source or in sibling tests/",
};

export function buildReport(rows, thresholds) {
  const targets = rows.map((row) => ({ ...row, pass: targetPasses(row, thresholds) }));
  const report = {
    ok: targets.every((row) => row.pass),
    threshold: { lines: thresholds.lines, branches: thresholds.branches },
    targets,
    test_runner: TEST_RUNNER,
  };
  report.prompt = buildPrompt(report);
  return report;
}

export function buildPrompt(report) {
  if (report.ok) {
    return "Coverage ok. Same tests must pass after simplify. Keep behavior; minimal loss.";
  }
  return [
    "Coverage thin. Do not simplify yet.",
    `Threshold lines ${report.threshold.lines}% branches ${report.threshold.branches}%.`,
    "Write colocated tests that pin intended behavior (call sites, docs, skill usage; not only current code).",
    "Rerun shared/check-coverage.mjs on the same paths. Loop until pass; stop after 3 tries and report gaps.",
    "Then simplify; rerun the same tests.",
    "Gaps:",
    report.targets.filter((row) => !row.pass).map(formatGap).join("\n"),
    `Runner: ${TEST_RUNNER.js}; layout: ${TEST_RUNNER.layout}`,
  ].join("\n");
}

export function targetPasses(row, thresholds) {
  if (row.test_exit && row.test_exit !== 0) return false;
  if (row.language === "js") {
    return row.lines_pct >= thresholds.lines && row.branches_pct >= thresholds.branches;
  }
  return Boolean(row.exercised) && row.lines_pct >= thresholds.lines;
}

function formatGap(row) {
  const bits = [
    row.path,
    `lines=${row.lines_pct}%`,
    `branches=${row.branches_pct}%`,
    `tests=${row.test_files.join(",") || "none"}`,
  ];
  appendUncovered(bits, row);
  if (row.error) bits.push(`error=${row.error}`);
  return `- ${bits.join(" ")}`;
}

function appendUncovered(bits, row) {
  if (row.uncovered_lines?.length) bits.push(`uncovered_lines=${row.uncovered_lines.join(",")}`);
  if (!row.uncovered_branches?.length) return;
  bits.push(`uncovered_branches=${row.uncovered_branches.map((b) => `${b.line}:${b.index}`).join(",")}`);
}
