import path from "node:path";
import { specsFor } from "./hookspec.mjs";
import { copyTreeFiles, Step } from "./plan_model.mjs";
import { mergeSettings } from "./settings_merge.mjs";
import { copySteps } from "./steps_copy.mjs";
import { isDir } from "./util.mjs";
const APPROVAL_GATE = "approval-gate";
const RESEARCH_REF = "research-ref";
const MANUAL = "manual";
const PR_TEMPLATE = "pr-template";

const CLONE_HINT = "no Public-AI clone beside this skill: copy the files by hand or run bootstrap from a clone";
const PATTERNS_HINT = "create ${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/privacy-patterns once (one extended regex per line: employer names, internal "
  + "hostnames; shared by all clones, never copy it between clones); no file warns, and blocks with scripts/check-privacy.sh --strict or PRIVACY_REQUIRE_PATTERNS=1";
const PRIVACY_REASON = "generic privacy gate; local patterns come from the user-level public-ai/privacy-patterns file and <git-dir>/info/privacy-patterns";
const GUARD_REASONS = {
  [APPROVAL_GATE]: "merge-gate guidance plus hook-bypass denials (commit/push per commit-and-ship)",
  [RESEARCH_REF]: "reports how far the checkout is behind the default branch",
};

const source = (ctx, rel) => (ctx.publicRoot ? path.join(ctx.publicRoot, rel) : null);
const missingClone = (id) => [new Step(id, MANUAL, "", CLONE_HINT)];

function settingsStep(ctx, spec, groups) {
  const [id, reason] = spec;
  const rel = ctx.settingsRel;
  const file = ctx.dest(rel);
  const outcome = mergeSettings(file, specsFor(groups), true);
  if (outcome.status === "invalid") return new Step(id, MANUAL, rel, rel + " is not valid JSON: add the " + groups.join(", ") + " hooks by hand");
  if (outcome.status === "skip") return new Step(id, "skip", rel, "hooks already registered");
  return new Step(id, outcome.status, rel, reason, { run: () => mergeSettings(file, specsFor(groups)) });
}

export function agentHookSteps(ctx) {
  const steps = [];
  if (ctx.on("agent-hooks")) {
    steps.push(settingsStep(ctx, ["agent-hooks", "PreToolUse size guard, PostToolUse docs lint and analyzer, Stop analyzer"],
      ["guard", "docs-lint", "analyzer", "stop"]));
  }
  if (ctx.on("post-git-hook")) {
    steps.push(settingsStep(ctx, ["post-git-hook", "PostToolUse(Bash) check after git commit, push, merge and pull"], ["post-git"]));
  }
  return steps;
}

const guardSpec = (ctx, id, name) => ({ id, path: "repo/guard/" + name, src: source(ctx, "repo/guard/" + name), reason: GUARD_REASONS[id] });
const adapterSpec = (ctx, id, name) => {
  const rel = "repo/guard/adapters/claude/" + name;
  return { id: id + ":adapter", path: rel, src: source(ctx, rel), reason: "Claude hook adapter for " + name };
};

function approvalGateSteps(ctx) {
  if (!ctx.on(APPROVAL_GATE)) return [];
  if (!ctx.publicRoot) return missingClone(APPROVAL_GATE);
  const specs = [guardSpec(ctx, APPROVAL_GATE, "git-approval-guard.sh"), adapterSpec(ctx, APPROVAL_GATE, "git-approval-guard.sh")];
  return [...copySteps(ctx, specs), settingsStep(ctx, ["approval-gate-hook", "PreToolUse(Bash) approval gate"], [APPROVAL_GATE])];
}

function researchRefSteps(ctx) {
  if (!ctx.on(RESEARCH_REF)) return [];
  if (!ctx.publicRoot) return missingClone(RESEARCH_REF);
  const specs = [guardSpec(ctx, RESEARCH_REF, "research-ref.sh"), adapterSpec(ctx, RESEARCH_REF, "research-ref.sh")];
  return [...copySteps(ctx, specs),
    settingsStep(ctx, ["research-ref-hook", "SessionStart hook speaks up when the checkout is behind"], [RESEARCH_REF])];
}

function privacySteps(ctx) {
  if (!ctx.on("privacy")) return [];
  if (!ctx.publicRoot) return missingClone("privacy");
  const specs = [
    ["scripts/check-privacy.sh", "repo/check-privacy.sh"],
    ["scripts/lib-privacy.sh", "repo/lib-privacy.sh"],
    ["scripts/lib-privacy-scan.sh", "repo/lib-privacy-scan.sh"],
    ["scripts/install-hooks.sh", "repo/install-hooks.sh"],
    ["shared/check-languages.sh", "shared/check-languages.sh"],
    ["shared/check-db-outcome.sh", "shared/check-db-outcome.sh"],
    ["shared/check-db-outcome.mjs", "shared/check-db-outcome.mjs"],
  ].map(([dest, from]) => ({
    id: "privacy:" + path.basename(dest), path: dest, src: source(ctx, from), reason: PRIVACY_REASON }));
  return [...copySteps(ctx, specs), new Step("privacy:patterns", MANUAL, "scripts/check-privacy.sh", PATTERNS_HINT)];
}

function aiRiskSteps(ctx) {
  if (!ctx.on("ai-risk")) return [];
  const base = source(ctx, "repo/ai-risk");
  if (!base || !isDir(base)) return missingClone("ai-risk");
  const specs = copyTreeFiles(path.join(base, "rules"), ".md").map((name) => ({
    id: "ai-risk:" + name, path: "docs/rules/" + name, src: path.join(base, "rules", name), reason: "risk tiers, merge policy and agent-stop rules" }));
  specs.push({ id: "ai-risk:policy", path: "docs/rules/ai-merge-policy.md", src: path.join(base, "assets", "ai-merge-policy.md"),
    reason: "declares the merge policy: conservative, auto-merge off" });
  for (const name of [
    "classify-tier.sh",
    "merge-policy.sh",
    "fast-track.sh",
    "check-migration-repair.sh",
    "check-migration-repair.mjs",
    "ai-risk_classify-shape.mjs",
    "ai-risk_contract-shape.mjs",
    "ai-risk_repair-shape.mjs",
    "ai-risk_shape-diff.mjs",
    "ai-risk_additive-sql.mjs",
    "ai-risk_sql-scan.mjs",
    "ai-risk_fast-track.mjs",
    "ai-risk_fast-track_defaults.mjs",
  ]) {
    specs.push({ id: "ai-risk:" + name, path: "scripts/ai-risk/" + name, src: path.join(base, "scripts", name), reason: "risk tier and policy lookup" });
  }
  return copySteps(ctx, specs);
}

export function templatePath(forge) {
  return { gitlab: ".gitlab/merge_request_templates/default.md", github: ".github/pull_request_template.md" }[forge] ?? null;
}

function prTemplateSteps(ctx) {
  if (!ctx.on(PR_TEMPLATE)) return [];
  const base = source(ctx, "development/build/verify-change");
  if (!base || !isDir(base)) return missingClone(PR_TEMPLATE);
  const file = templatePath(ctx.detected.git.forge);
  const specs = [{ id: "pr-template:check", path: "scripts/clean-code/check-pr-body.sh",
    src: path.join(base, "scripts", "check-pr-body.sh"), reason: "validates a PR body against the template" }];
  if (!file) {
    return [new Step(PR_TEMPLATE, MANUAL, "", "no GitLab or GitHub remote: place assets/pr-body.md as the forge's PR template by hand"),
      ...copySteps(ctx, specs)];
  }
  specs.unshift({ id: PR_TEMPLATE, path: file, src: path.join(base, "assets", "pr-body.md"),
    reason: "PR/MR description template with the review guide, risk and proof sections" });
  return copySteps(ctx, specs);
}

function uiListsSteps(ctx) {
  if (!ctx.on("ui-lists")) return [];
  const specs = ["branding.json", "design-systems.json"].map((name) => ({ id: "ui-lists:" + name, path: ".ai/ui/" + name,
    src: path.join(ctx.assets, "ui", name), reason: "precedence list with one generic default entry: add brand or design-system entries above it" }));
  return copySteps(ctx, specs);
}

const RUN_PIPELINES = new Set(["app", "static-site"]);
const RUN_SCRIPTS = [
  "run.sh", "preview", "preview-mock", "dev", "dev-mock", "debug", "debug-mock", "chaos",
  "stop", "status", "logs", "reset", "journeys",
];
const RUN_CHECKS = [
  ["check-run-modes.sh", "fails when run/ or the README boot section is missing"],
  ["check-run-modes.mjs", "fails when run/ or the README boot section is missing"],
  ["check-run-modes_detect.mjs", "detects app repos with server or UI signals"],
  ["git-root.mjs", "resolves the git root for check-run-modes"],
  ["check-design-tokens.sh", "fails on raw colors outside design-system paths"],
  ["check-design-tokens.mjs", "fails on raw colors outside design-system paths"],
  ["check-design-tokens_scan.mjs", "scans UI files for raw colors"],
  ["list-source-files.mjs", "glob match helper for design-token allow paths"],
  ["stack-paths.mjs", "loads designSystemPathGlobs for design-token allow paths"],
];

function runModesSteps(ctx) {
  if (!ctx.on("run-modes")) return [];
  if (!RUN_PIPELINES.has(pipelineProfile(ctx))) return [];
  if (!ctx.publicRoot) return missingClone("run-modes");
  return copySteps(ctx, [...runScriptSpecs(ctx), ...runCheckSpecs(ctx)]);
}

function pipelineProfile(ctx) {
  const recommend = ctx.detected && ctx.detected.recommend;
  return (recommend && recommend.pipeline_profile) || "app";
}

function runScriptSpecs(ctx) {
  const runDir = path.join(ctx.assets, "run");
  return RUN_SCRIPTS.map((name) => ({
    id: "run-modes:" + name,
    path: "run/" + name,
    src: path.join(runDir, name),
    reason: "app boot engine, presets, and actions (shared/run-modes.md)",
  }));
}

function runCheckSpecs(ctx) {
  return RUN_CHECKS.map(([name, reason]) => ({
    id: "run-modes:" + name,
    path: "shared/" + name,
    src: source(ctx, "shared/" + name),
    reason,
  }));
}

function watchScaffoldSteps(ctx) {
  if (!ctx.on("skills")) return [];
  return copySteps(ctx, [{
    id: "watch-scaffold",
    path: ".ai/watch.md",
    src: path.join(ctx.assets, "watch", "repo-watch.md"),
    reason: "repo-level event-driven watch scaffold; rules live in the watch skill",
  }]);
}

export function addonFileSteps(ctx) {
  return [...uiListsSteps(ctx), ...runModesSteps(ctx), ...watchScaffoldSteps(ctx), ...privacySteps(ctx),
    ...approvalGateSteps(ctx), ...researchRefSteps(ctx), ...aiRiskSteps(ctx), ...prTemplateSteps(ctx)];
}
