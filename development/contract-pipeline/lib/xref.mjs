import { mappingErrors } from "../../../shared/knowledge/mapping.mjs";
import { LINK_STATUSES, SCHEMA_VERSION, WAIVER_STATUSES } from "./common.mjs";

export const SCORE_MAX = 10;
export const isValidScore = (score) => Number.isInteger(score) && score >= 0 && score <= SCORE_MAX;

export function newEntry(req) {
  return {
    rfp_id: req.id,
    rfp_hash: req.hash,
    acceptance: { criterion: `PASS when documented evidence shows: ${req.text}`, evidence: null },
    waiver: null,
    links: [],
    ...(req.tier === "soft" ? { score: null } : {}),
  };
}

export function scaffoldXref(requirements, existing) {
  const have = new Map((existing?.entries ?? []).map((e) => [e.rfp_id, e]));
  const known = new Set(requirements.map((r) => r.id));
  const entries = requirements.map((r) => have.get(r.id) ?? newEntry(r));
  const extra = [...have].filter(([id]) => !known.has(id)).map(([, entry]) => entry);
  return { schema_version: SCHEMA_VERSION, entries: [...entries, ...extra] };
}

export function structuralErrors(xref) {
  if (!Array.isArray(xref.entries)) return ["xref.json: missing 'entries' list"];
  return mappingErrors(xref.entries, { idOf: (e) => e.rfp_id, linkStatuses: LINK_STATUSES, waiverStatuses: WAIVER_STATUSES, keyFields: ["doc", "address"], entryErrors });
}

function entryErrors(entry, id) {
  const errors = [];
  if (!String(entry.acceptance?.criterion ?? "").trim()) errors.push(`${id}: empty acceptance criterion`);
  if (entry.score !== undefined && entry.score !== null && !isValidScore(entry.score)) {
    errors.push(`${id}: score must be an integer 0..10, got ${JSON.stringify(entry.score)}`);
  }
  return errors;
}
