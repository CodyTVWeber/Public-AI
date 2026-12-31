import { ERROR_RATE_MULTIPLIER, MIN_ERROR_COUNT } from "./config.mjs";

export function compareHealthWindows(input) {
  const rules = readRules(input?.rules);
  const baseline = normalizeWindow(input?.baseline);
  const sample = normalizeWindow(input?.sample);
  const rateRegression = isRateRegression({ baseline, sample, ...rules });
  const newSignatures = newSignatureList(baseline.signatures, sample.signatures);
  return {
    ok: !(rateRegression || newSignatures.length > 0),
    rateRegression,
    newSignatures,
    baselineCount: baseline.errorCount,
    sampleCount: sample.errorCount,
    baselineRate: baseline.rate,
    sampleRate: sample.rate,
    ...rules,
    reason: failureReason({ rateRegression, newSignatures, sample, rules }),
  };
}

function readRules(rules) {
  return {
    multiplier: Number(rules?.multiplier ?? ERROR_RATE_MULTIPLIER),
    minCount: Number(rules?.minCount ?? MIN_ERROR_COUNT),
  };
}

function normalizeWindow(window) {
  const errorCount = Number(window?.errorCount ?? 0);
  const windowMs = Math.max(1, Number(window?.windowMs ?? 1));
  return {
    errorCount,
    windowMs,
    rate: errorCount / windowMs,
    signatures: Array.isArray(window?.signatures) ? window.signatures : [],
  };
}

function isRateRegression({ baseline, sample, multiplier, minCount }) {
  if (sample.errorCount < minCount) return false;
  return sample.rate > multiplier * Math.max(baseline.rate, Number.EPSILON);
}

function newSignatureList(baselineSignatures, sampleSignatures) {
  const before = new Set(baselineSignatures.map((row) => String(row.signature || "")));
  return sampleSignatures
    .map((row) => String(row.signature || ""))
    .filter((signature) => signature && !before.has(signature));
}

function failureReason({ rateRegression, newSignatures, sample, rules }) {
  if (newSignatures.length > 0) {
    return `new error signatures: ${newSignatures.slice(0, 5).join(", ")}`;
  }
  if (rateRegression) {
    return `error rate over ${rules.multiplier}x baseline with count >= ${rules.minCount} (sample=${sample.errorCount})`;
  }
  return "healthy";
}
