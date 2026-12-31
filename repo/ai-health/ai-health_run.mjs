import { checkWiring } from "./ai-health_wiring.mjs";
import { checkReach } from "./ai-health_reach.mjs";
import { reuseChecks, reuseHardFails, learnAdapterModule } from "./ai-health_reuse.mjs";
import { loadProof } from "./ai-health_load.mjs";
import { runCanary, canaryFailed } from "./ai-health_canary.mjs";
import { unusedReport } from "./ai-health_unused.mjs";
import { densityReport } from "./ai-health_density.mjs";
import { eagerReport } from "./ai-health_eager.mjs";
import { dupesReport } from "./ai-health_dupes.mjs";
import { overlapReport } from "./ai-health_overlap.mjs";
import { generalizeReport } from "./ai-health_generalize.mjs";
import { EXIT_FAIL, EXIT_OK } from "./ai-health_const.mjs";
import { collectMarker } from "./ai-health_collect.mjs";
import { buildBatch, renderBatch } from "./ai-health_batch.mjs";
import { gateBatch } from "./ai-health_gate.mjs";
import { postBatch } from "./ai-health_post.mjs";
import { runSweep } from "./ai-health_sweep.mjs";

export async function runHealth(args) {
  const job = { root: args.root, home: args.home, logs: args.logs };
  if (args.collect) return collectOnly(job, args);
  if (args.batch) return batchOnly(job, args);
  if (args.sweep) return runSweep({ root: args.root, dryRun: args.dryRun, depth: args.depth });
  const report = args.canary && !args.ci && !args.report ? canaryOnly() : await fullReport(job, args);
  return { report, code: exitCode(args, report) };
}

function collectOnly(job, args) {
  const marker = { slug: args.slug, grade: Number(args.grade), tag: args.tag, session: args.session };
  const report = { mode: "collect", ...collectMarker({ home: job.home, marker }) };
  return { report, code: EXIT_OK };
}

function batchOnly(job, args) {
  const batch = buildBatch({ root: job.root, home: job.home });
  const body = renderBatch(batch);
  const gate = gateBatch({ root: job.root, body });
  const posted = postBatch({ post: args.post, gate, week: batch.week, body, root: job.root, home: job.home });
  return { report: { mode: "batch", batch, body, gate, posted }, code: gate.ok ? EXIT_OK : EXIT_FAIL };
}

function canaryOnly() {
  const canary = runCanary();
  return { mode: "canary", canary, hard: canaryFailed(canary) ? ["canary"] : [] };
}

async function fullReport(job, args) {
  const wiring = checkWiring(job.root);
  const reach = checkReach(job.root);
  const reuse = reuseChecks(job);
  const report = layerOne({ job, wiring, reach, reuse });
  report.mode = modeOf(args);
  report.load = await loadProof(job);
  Object.assign(report, advisoryLayers(job));
  report.canary = args.canary ? runCanary() : { skipped: true };
  report.hard = hardList({ wiring, reach, reuse });
  return report;
}

function layerOne(parts) {
  return {
    wiring: parts.wiring,
    reach: { unreachable: parts.reach.unreachable, reached: parts.reach.reached.length },
    reuse: summarizeReuse(parts.reuse),
    learnAdapters: Boolean(learnAdapterModule(parts.job.root)),
  };
}

function advisoryLayers(job) {
  return {
    unused: unusedReport(job.root),
    density: densityReport(job.root),
    eager: eagerReport(job),
    dupes: dupesReport(job.root),
    overlap: overlapReport(job.root),
    generalize: generalizeReport(job.root),
  };
}

function hardList(parts) {
  return [
    ...parts.wiring.hard.map((row) => row.detail),
    ...parts.reach.hard.map((row) => row.path),
    ...reuseHardFails(parts.reuse),
  ];
}

function summarizeReuse(reuse) {
  return {
    catalog: reuse.catalog.status,
    links: reuse.links.status,
    slash: reuse.slash.status,
    verify: reuse.verify.skipped ? "skipped" : reuse.verify.status,
  };
}

function modeOf(args) {
  if (args.ci) return "ci";
  if (args.canary) return "canary";
  return "report";
}

function exitCode(args, report) {
  if (args.canary && canaryFailed(report.canary)) return EXIT_FAIL;
  if (args.ci && report.hard.length) return EXIT_FAIL;
  return EXIT_OK;
}
