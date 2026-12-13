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
  const seen = new Set();
  return xref.entries.flatMap((entry) => {
    const duplicate = seen.has(entry.rfp_id) ? [`${entry.rfp_id}: duplicate entry`] : [];
    seen.add(entry.rfp_id);
    return [...duplicate, ...entryErrors(entry)];
  });
}

function entryErrors(entry) {
  const id = entry.rfp_id ?? "?";
  const errors = [];
  if (!String(entry.acceptance?.criterion ?? "").trim()) errors.push(`${id}: empty acceptance criterion`);
  if (entry.waiver && !WAIVER_STATUSES.includes(entry.waiver.status)) {
    errors.push(`${id}: waiver.status must be one of [${WAIVER_STATUSES.join(", ")}]`);
  }
  (entry.links ?? []).forEach((link, i) => errors.push(...linkErrors(id, link, i)));
  if (entry.score !== undefined && entry.score !== null && !isValidScore(entry.score)) {
    errors.push(`${id}: score must be an integer 0..10, got ${JSON.stringify(entry.score)}`);
  }
  return errors;
}

function linkErrors(id, link, index) {
  const errors = [];
  if (!String(link.doc ?? "").trim() || !String(link.address ?? "").trim()) errors.push(`${id}: link[${index}] needs doc and address`);
  if (!LINK_STATUSES.includes(link.status)) errors.push(`${id}: link[${index}] status must be one of [${LINK_STATUSES.join(", ")}]`);
  return errors;
}
