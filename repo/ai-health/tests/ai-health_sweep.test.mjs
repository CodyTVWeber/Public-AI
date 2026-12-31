import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarizeOutput } from "../ai-health_sweep_parse.mjs";
import {
  decideIssueAction,
  deltaVsPrior,
  failingSignals,
  fingerprintSet,
  fingerprintsChanged,
  parsePrior,
  renderIssueBody,
  summaryTable,
} from "../ai-health_sweep_issue.mjs";
import { loadSweepChecks } from "../ai-health_sweep_load.mjs";
import { gitRoot } from "../ai-health_fs.mjs";

test("sweep aggregates exit fail and warn counts from output", () => {
  const text = [
    "FAIL shared/foo.mjs (exit 1)",
    '{"errors":[{"file":"a.mjs"},{"file":"b.mjs"}],"warnings":[{"file":"c.mjs"}]}',
    "WARN layer_folder",
  ].join("\n");
  const summary = summarizeOutput(text);
  assert.equal(summary.fail_count >= 3, true);
  assert.equal(summary.warn_count >= 2, true);
  assert.equal(summary.top_offenders.includes("a.mjs"), true);
  assert.ok(summary.top_offenders.length <= 10);
});

test("delta vs prior reports numeric deltas", () => {
  const current = {
    checks: [
      { name: "suite", exit: 1, fail_count: 2, warn_count: 0 },
      { name: "links", exit: 0, fail_count: 0, warn_count: 1 },
    ],
  };
  const prior = {
    checks: [
      { name: "suite", exit: 0, fail_count: 0, warn_count: 0 },
      { name: "links", exit: 0, fail_count: 0, warn_count: 0 },
    ],
  };
  const rows = deltaVsPrior(current, prior);
  assert.equal(rows[0].fail_count.delta, 2);
  assert.equal(rows[1].warn_count.delta, 1);
});

test("issue decision create update close", () => {
  const red = [{ name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["a.mjs"] }];
  const green = [{ name: "suite", exit: 0, fail_count: 0, warn_count: 0, top_offenders: [] }];
  assert.equal(decideIssueAction({ checks: red, openIssue: null }).action, "create");
  assert.equal(decideIssueAction({ checks: red, openIssue: { number: 1, body: "" } }).action, "update");
  assert.equal(decideIssueAction({ checks: green, openIssue: { number: 1, body: "" } }).action, "close");
  assert.equal(decideIssueAction({ checks: green, openIssue: null }).action, "none");
  assert.equal(
    decideIssueAction({
      checks: green,
      size: { scrutinize: [{ folder: "shared/scripts", reason: "files", value: 30, limit: 25 }] },
      openIssue: null,
    }).action,
    "create",
  );
});

test("fingerprint set is stable for the same offenders", () => {
  const a = [{ name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["b.mjs", "a.mjs"] }];
  const b = [{ name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["a.mjs", "b.mjs"] }];
  const fa = fingerprintSet(a);
  const fb = fingerprintSet(b);
  assert.equal(fingerprintsChanged(fa, fb), false);
  const signals = failingSignals(a);
  assert.equal(signals[0].source, "ci");
  assert.equal(signals[0].kind, "bug");
  assert.match(signals[0].fingerprint, /^[a-f0-9]{64}$/);
});

test("comment only when fingerprints change", () => {
  const first = [{ name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["a.mjs"] }];
  const body = renderIssueBody({ checks: first, sprawl: {} }, { checks: [] });
  const same = decideIssueAction({ checks: first, openIssue: { number: 2, body }, priorBody: body });
  assert.equal(same.action, "update");
  assert.equal(same.comment, false);
  const changed = [
    { name: "suite", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["a.mjs"] },
    { name: "links", exit: 1, fail_count: 1, warn_count: 0, top_offenders: ["x.md"] },
  ];
  const next = decideIssueAction({ checks: changed, openIssue: { number: 2, body }, priorBody: body });
  assert.equal(next.comment, true);
});

test("parsePrior reads embedded json and summary table renders", () => {
  const report = {
    checks: [{ name: "suite", exit: 0, fail_count: 0, warn_count: 0, duration: 12, top_offenders: [] }],
    sprawl: { skills: 1 },
    issues: { skipped: true, reason: "no-token" },
  };
  const body = renderIssueBody(report, { checks: [] });
  const prior = parsePrior(body);
  assert.equal(prior.checks[0].name, "suite");
  assert.equal(prior.issues.skipped, true);
  assert.match(body, /## Issues/);
  assert.match(summaryTable(report.checks), /\| suite \| 0 \|/);
});

test("loadSweepChecks reads automation.yml sweep_checks", () => {
  const root = gitRoot();
  const checks = loadSweepChecks(root);
  const names = checks.map((row) => row.name);
  assert.ok(names.includes("suite"));
  assert.ok(names.includes("quality_all"));
  assert.ok(names.includes("import_cycles"));
  assert.ok(names.includes("complexity"));
  assert.ok(names.includes("ai_health_ci"));
  assert.equal(checks.every((row) => row.run.length > 0), true);
});

test("sweep_checks names match pinned fixture", () => {
  const pinned = JSON.parse(readFileSync(new URL("./fixtures/sweep_checks.json", import.meta.url), "utf8"));
  const names = loadSweepChecks(gitRoot()).map((row) => row.name);
  assert.deepEqual(names, pinned.names);
  assert.equal(names.includes("complexity"), true);
});
