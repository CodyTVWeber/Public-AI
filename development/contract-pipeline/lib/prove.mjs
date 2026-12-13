import { SCHEMA_VERSION, addressId, countBy } from "./common.mjs";
import { structuralErrors } from "./xref.mjs";
import { citationErrors } from "./cites.mjs";

import { SCORE_MAX, isValidScore } from "./xref.mjs";

const FAILURE_KINDS = ["unlinked", "empty_commentary", "dangling_rfp_id", "dangling_address", "stale", "structural"];
const MAX_LISTED = 200;
const hasText = (value) => String(value ?? "").trim() !== "";
const linkAddress = (link) => addressId(link.doc ?? "?", link.address ?? "?");

export function knownAddresses(doc) {
  if (!doc) return null;
  return new Set(Object.entries(doc.docs ?? {}).flatMap(([name, v]) => (v.addresses ?? []).map((a) => addressId(name, a))));
}

const isSoft = (req) => req.tier === "soft";

export function prove(requirements, xref, addresses) {
  const ids = new Set(requirements.map((r) => r.id));
  const failures = Object.fromEntries(FAILURE_KINDS.map((k) => [k, []]));
  failures.structural = [...structuralErrors(xref), ...citationErrors(requirements)];
  const entries = new Map();
  for (const entry of xref.entries ?? []) {
    if (!entries.has(entry.rfp_id)) entries.set(entry.rfp_id, entry);
    if (!ids.has(entry.rfp_id)) failures.dangling_rfp_id.push({ rfp_id: entry.rfp_id, detail: "entry for unknown RFP ID" });
  }
  const status = new Map();
  const soft = [];
  const softNotes = [];
  for (const req of requirements) {
    if (!isSoft(req)) {
      status.set(req.id, proveRequirement({ req, entry: entries.get(req.id), addresses, failures }));
      continue;
    }
    const own = Object.fromEntries(FAILURE_KINDS.map((k) => [k, []]));
    const state = proveRequirement({ req, entry: entries.get(req.id), addresses, failures: own });
    status.set(req.id, state);
    softNotes.push(...softFindings(own));
    soft.push(softScore(req, entries.get(req.id), state));
  }
  return { status, failures, soft, softNotes };
}

function proveRequirement({ req, entry, addresses, failures }) {
  const links = entry?.links ?? [];
  for (const link of links) checkLink({ req, link, addresses, failures });
  if (entry?.rfp_hash && entry.rfp_hash !== req.hash) {
    failures.stale.push({ rfp_id: req.id, detail: "requirement text changed since linking" });
  }
  if (links.some((link) => hasText(link.commentary))) return "linked";
  if (entry?.waiver && hasText(entry.waiver.rationale)) return `waived-${entry.waiver.status}`;
  failures.unlinked.push({ rfp_id: req.id, section: req.section, text: req.text.slice(0, 100) });
  return "unlinked";
}

function softFindings(own) {
  return Object.entries(own).flatMap(([kind, items]) => items.map((item) => ({ kind, ...item })));
}

function softScore(req, entry, state) {
  const scored = isValidScore(entry?.score);
  const usable = scored && state !== "unlinked";
  return { rfp_id: req.id, section: req.section, score: usable ? entry.score : 0, scored: usable, status: state };
}

function checkLink({ req, link, addresses, failures }) {
  const address = linkAddress(link);
  if (!hasText(link.commentary)) failures.empty_commentary.push({ rfp_id: req.id, address });
  if (addresses && !addresses.has(address)) failures.dangling_address.push({ rfp_id: req.id, address });
}

export function buildReport({ requirements, xref, proof, addressCheck }) {
  const { status, failures, soft, softNotes } = proof;
  const failureCounts = Object.fromEntries(Object.entries(failures).map(([k, v]) => [k, v.length]));
  const total = Object.values(failureCounts).reduce((a, b) => a + b, 0);
  const linkCount = (xref.entries ?? []).reduce((n, e) => n + (e.links ?? []).length, 0);
  const hardIds = new Set(requirements.filter((r) => !isSoft(r)).map((r) => r.id));
  const hardStatus = [...status].filter(([id]) => hardIds.has(id)).map(([, s]) => s);
  return {
    schema_version: SCHEMA_VERSION,
    pass: total === 0,
    summary: {
      requirements: requirements.length,
      hard: hardIds.size,
      soft: soft.length,
      by_status: Object.fromEntries(countBy(hardStatus, (s) => s)),
      links: linkCount,
      address_check: addressCheck,
      failures: failureCounts,
    },
    soft: softSummary(soft),
    warnings: softWarnings(soft),
    by_section: bySection(requirements, status),
    failures,
    soft_notes: softNotes,
  };
}

const round = (value, places) => Number(value.toFixed(places));

function softSummary(soft) {
  const numerator = soft.reduce((sum, item) => sum + item.score, 0);
  const denominator = SCORE_MAX * soft.length;
  const ratio = denominator ? numerator / denominator : null;
  const positive = soft.filter((item) => item.score > 0).length;
  return {
    soft_count: soft.length,
    numerator,
    denominator,
    ratio: ratio === null ? null : round(ratio, 4),
    percentage: ratio === null ? null : round(ratio * 100, 1),
    scored_above_zero: positive,
    scored_zero: soft.length - positive,
    display: ratio === null ? "n/a (no soft requirements)" : `${numerator}/${denominator} (${round(ratio * 100, 1)}%)`,
    items: soft,
  };
}

function softWarnings(soft) {
  if (soft.length === 0 || soft.some((item) => item.score > 0)) return [];
  return [`all ${soft.length} soft ("may") requirements score 0: high risk the client dislikes the overall submission`];
}

function bySection(requirements, status) {
  const sections = {};
  for (const req of requirements) {
    sections[req.section] ??= {};
    const state = status.get(req.id);
    sections[req.section][state] = (sections[req.section][state] ?? 0) + 1;
  }
  return sections;
}

export function renderCoverage(report) {
  const s = report.summary;
  const head = [
    `# Coverage report: ${report.pass ? "PASS" : "FAIL"}`, "",
    `- requirements: ${s.requirements} (hard ${s.hard}, soft ${s.soft})`, `- hard by status: ${JSON.stringify(s.by_status)}`, `- links: ${s.links}`,
    `- address check: ${s.address_check ? "on" : "off (no addresses.json)"}`, `- failures: ${JSON.stringify(s.failures)}`, "",
    "## By section", "", "| Section | Status counts |", "|---|---|",
    ...Object.entries(report.by_section).map(([k, v]) => `| ${k} | ${JSON.stringify(v)} |`),
  ];
  const details = Object.entries(report.failures).filter(([, items]) => items.length).flatMap(failureBlock);
  details.push(...softSection(report));
  return [...head, ...details].join("\n");
}

function failureBlock([kind, items]) {
  const describe = (i) => (typeof i === "string" ? `- ${i}` : "- " + Object.entries(i).map(([k, v]) => `${k}=${v}`).join(", "));
  const more = items.length > MAX_LISTED ? [`- ... ${items.length - MAX_LISTED} more in coverage-report.json`] : [];
  return ["", `## ${kind} (${items.length})`, "", ...items.slice(0, MAX_LISTED).map(describe), ...more];
}
function softSection(report) {
  const soft = report.soft;
  if (soft.soft_count === 0) return [];
  const lines = [
    "", `## Soft requirements ("may") — non-blocking`, "",
    `- score: ${soft.display}`,
    `- items with score > 0: ${soft.scored_above_zero}; with score 0: ${soft.scored_zero}`, "",
    "| Soft requirement | Score | Status |", "|---|---:|---|",
    ...soft.items.map((item) => `| ${item.rfp_id} | ${item.score} | ${item.status} |`),
  ];
  if (report.warnings.length) lines.push("", ...report.warnings.map((w) => `- WARNING: ${w}`));
  if (report.soft_notes.length) {
    lines.push("", `### Soft notes (not blocking, ${report.soft_notes.length})`, "");
    lines.push(...report.soft_notes.map((n) => "- " + Object.entries(n).map(([k, v]) => `${k}=${v}`).join(", ")));
  }
  return lines;
}
