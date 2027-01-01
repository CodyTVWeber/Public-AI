import { restrictionMatchers } from "./restriction-schema.mjs";

export function raiseTier(input) {
  let next = input.tier;
  let why = "";
  for (const item of input.restrictions) {
    if (!matchesRestriction(input.pathName, item.doc)) continue;
    if (rank(item.doc.min_risk) > rank(next)) {
      next = item.doc.min_risk;
      why = "restriction " + item.name + " raises floor to " + next;
    }
  }
  return why ? { tier: next, why } : { tier: input.tier, why: "" };
}

export function matchesRestriction(pathName, doc) {
  const matchers = restrictionMatchers(doc);
  const lc = pathName.toLowerCase();
  if (matchers.paths.some((glob) => globMatch(lc, glob.toLowerCase()))) return true;
  if (matchers.tables.some((name) => tokenMatch(lc, name.toLowerCase()))) return true;
  if (matchers.columns.some((name) => columnMatch(lc, name.toLowerCase()))) return true;
  if (matchers.functions.some((name) => tokenMatch(lc, name.toLowerCase()))) return true;
  return false;
}

export function restrictionFileTier(pathName, mutated) {
  if (!isRestrictionPath(pathName)) return null;
  if (mutated) return { tier: "high", why: "restriction file edited or deleted" };
  return { tier: "low", why: "new restriction file" };
}

export function isRestrictionPath(pathName) {
  return /(^|\/)\.ai\/risk\/restrictions\/[^/]+\.yml$/.test(pathName);
}

export function isRatchetCode(pathName) {
  const lc = pathName.toLowerCase();
  return /(^|\/)ai-risk\/scripts\/(classify-tier\.sh|check-restrictions\.mjs|fold-restrictions\.mjs|propose-restriction\.mjs|restriction-[^/]+\.mjs|ai-risk_classify-shape\.mjs|ai-risk_shape-diff\.mjs)$/.test(lc);
}

function columnMatch(pathName, column) {
  if (tokenMatch(pathName, column)) return true;
  const parts = column.split(".");
  return parts.length === 2 && tokenMatch(pathName, parts[0]) && tokenMatch(pathName, parts[1]);
}

function globMatch(pathName, glob) {
  return new RegExp("^" + globToRegex(glob) + "$").test(pathName);
}

function globToRegex(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const stars = escaped.replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*");
  return stars.replace(/\u0000/g, ".*").replace(/\?/g, "[^/]");
}

function tokenMatch(pathName, token) {
  if (!token) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(^|/|[._-])" + escaped + "([./_-]|$)").test(pathName);
}

function rank(tier) {
  if (tier === "high") return RANK_HIGH;
  if (tier === "medium") return RANK_MEDIUM;
  return RANK_LOW;
}

const RANK_LOW = 1;
const RANK_MEDIUM = 2;
const RANK_HIGH = 3;
