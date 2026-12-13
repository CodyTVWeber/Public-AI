import { addressId } from "../common.mjs";
import { buildReport, knownAddresses, prove } from "../prove.mjs";
import { addressesOf, slug } from "./docs.mjs";
import { citesOf } from "../cites.mjs";

export const fileId = (id) => String(id).replace(/[^A-Za-z0-9._-]/g, "_");
export const stateKind = (state) => (String(state).startsWith("waived") ? "waived" : state);

export function buildModel({ requirementsDoc, xref, docs, report, rfpText, marker = "c", skins = new Map(), mounts = [], pdf = false, labels = {} }) {
  const requirements = requirementsDoc.requirements;
  const proof = prove(requirements, xref, knownAddresses(addressesOf(docs)));
  const docMap = new Map(docs.map((d) => [d.name, d]));
  const entries = new Map((xref.entries ?? []).map((e) => [e.rfp_id, e]));
  const soft = new Map(proof.soft.map((s) => [s.rfp_id, s]));
  const sections = buildSections(requirementsDoc);
  const context = { proof, docMap, soft, sections };
  const items = requirements.map((req) => buildItem(req, entries.get(req.id), context));
  return {
    items,
    marker,
    skins,
    mounts,
    pdf,
    labels,
    sections,
    docs,
    docMap,
    backrefs: indexBackrefs(items),
    report: report ?? buildReport({ requirements, xref, proof, addressCheck: true }),
    rfpLines: rfpText ? rfpText.split("\n") : null,
  };
}

function buildSections(requirementsDoc) {
  const meta = new Map((requirementsDoc.sections ?? []).map((s) => [s.id, s]));
  const sections = new Map();
  const reqs = requirementsDoc.requirements;
  for (const id of [...reqs.map((req) => req.section), ...reqs.flatMap((req) => citesOf(req).map((c) => c.section))]) {
    if (sections.has(id)) continue;
    const info = meta.get(id);
    const subsections = new Map((info?.subsections ?? []).map((s) => [s.id, s.title]));
    const title = info?.title ?? "Front matter";
    const label = info?.number ? `${info.number}. ${title}` : title;
    sections.set(id, { id, title, label, number: info?.number ?? null, slug: slug(id), subsections, items: [] });
  }
  return sections;
}

function buildItem(req, entry, { proof, docMap, soft, sections }) {
  const section = sections.get(req.section);
  const item = {
    req,
    id: req.id,
    fileId: fileId(req.id),
    tier: req.tier === "soft" ? "soft" : "hard",
    state: proof.status.get(req.id) ?? "unlinked",
    entry: entry ?? null,
    waiver: entry?.waiver ?? null,
    score: soft.get(req.id) ?? null,
    section,
    cites: citesOf(req).map((c) => ({ ...c, sectionInfo: sections.get(c.section) })),
    links: (entry?.links ?? []).map((link) => ({ ...link, clause: docMap.get(link.doc)?.clauses.get(link.address) ?? null })),
  };
  for (const s of new Set(item.cites.map((c) => c.sectionInfo))) s.items.push(item);
  return item;
}

function indexBackrefs(items) {
  const backrefs = new Map();
  for (const item of items) {
    for (const link of item.links) {
      const key = addressId(link.doc, link.address);
      if (!backrefs.has(key)) backrefs.set(key, []);
      backrefs.get(key).push({ item, link });
    }
  }
  return backrefs;
}

export const backrefsOf = (model, clause) => model.backrefs.get(addressId(clause.doc, clause.address)) ?? [];

export function sectionCounts(section) {
  const count = (pred) => section.items.filter(pred).length;
  return {
    total: section.items.length,
    hard: count((i) => i.tier === "hard"),
    soft: count((i) => i.tier === "soft"),
    linked: count((i) => i.state === "linked"),
    waived: count((i) => stateKind(i.state) === "waived"),
    unlinked: count((i) => i.state === "unlinked"),
  };
}
