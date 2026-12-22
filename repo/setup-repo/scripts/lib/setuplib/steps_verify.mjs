import fs from "node:fs";
import { fileStep } from "./plan_model.mjs";

const VERIFY_REL = ".ai/verify.json";
const HOSTED = new Set(["gitlab", "github"]);

export function verifyDeclSteps(ctx) {
  const profile = pipelineOf(ctx);
  const ci = resolveCi(ctx);
  const body = bodyFor(ctx.dest(VERIFY_REL), profile, ci);
  if (body === null) return [];
  return [fileStep(ctx, {
    id: "verify-json",
    path: VERIFY_REL,
    reason: "declares pipeline profile " + profile + " and ci " + ci,
  }, body)];
}

export function verifyExcludePath() {
  return VERIFY_REL;
}

function pipelineOf(ctx) {
  return ctx.detected.recommend.pipeline_profile || "app";
}

function resolveCi(ctx) {
  const provider = ctx.detected.ci.provider;
  if (provider && provider !== "none" && HOSTED.has(provider)) return "auto";
  return "local";
}

function bodyFor(dest, profile, ci) {
  if (!fs.existsSync(dest)) return JSON.stringify({ profile, ci }, null, 2) + "\n";
  const current = readObject(dest);
  if (!current) return null;
  if (current.profile && current.ci) return null;
  const next = { ...current };
  if (!next.profile) next.profile = profile;
  if (!next.ci) next.ci = ci;
  return JSON.stringify(next, null, 2) + "\n";
}

function readObject(dest) {
  try {
    const current = JSON.parse(fs.readFileSync(dest, "utf8"));
    if (!current || typeof current !== "object" || Array.isArray(current)) return null;
    return current;
  } catch {
    return null;
  }
}
