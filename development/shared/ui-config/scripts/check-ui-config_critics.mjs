export const CRITIC_IDS = [
  "era",
  "anti-ai-slop",
  "lovability",
  "motion",
  "journey-progress",
  "peak-end",
  "audio-craft",
  "progressive-learning",
  "user-guidance",
];

export const DEFAULT_CRITICS = ["era", "anti-ai-slop"];

const CRITIC_SET = new Set(CRITIC_IDS);

export function resolveCritics(value) {
  if (!isObject(value) || value.critics === undefined) return [...DEFAULT_CRITICS];
  return Array.isArray(value.critics) ? [...value.critics] : [];
}

export function criticsErrors(critics) {
  if (critics === undefined) return [];
  if (!Array.isArray(critics) || !critics.length) return ["critics must be a non-empty string array"];
  const errors = [];
  const seen = new Set();
  for (const id of critics) {
    if (!nonEmptyString(id)) {
      errors.push("critics entries must be non-empty strings");
      continue;
    }
    if (!CRITIC_SET.has(id)) errors.push("critics unknown id: " + id);
    if (seen.has(id)) errors.push("critics duplicate id: " + id);
    seen.add(id);
  }
  return errors;
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
