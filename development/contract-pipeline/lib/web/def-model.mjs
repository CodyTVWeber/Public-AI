import { basename, extname } from "node:path";
import { noteOf } from "../../../../shared/knowledge/definitions.mjs";
import { fileId } from "./model.mjs";
import { paths } from "./layout.mjs";

const splitWhere = (list) => [...new Set(list.flatMap((w) => w.split("; ")))];

export function groupOf(id) {
  const sec = /^(\S+) §/.exec(id);
  if (sec) return sec[1] + " §";
  const ex = /^(Exhibit|Schedule) ([A-Z])/.exec(id);
  if (ex) return ex[1] + " " + ex[2];
  if (id.includes("-")) return id.slice(0, id.indexOf("-"));
  return /^[A-Za-z]+/.exec(id)?.[0] ?? "other";
}

export const groupKey = (group) => group.replace(/\s+/g, "-");

function parentAddresses(section) {
  const out = [section];
  let s = section;
  while (/\.\d+$/.test(s)) out.push((s = s.replace(/\.\d+$/, "")));
  return out;
}

function rfpTarget(model, section) {
  const nums = parentAddresses(section.replace(/^§/, ""));
  const sec = [...model.sections.values()].find((s) => s.number && nums.includes(String(s.number).replace(/\.$/, "")));
  return sec ? { path: paths.rfpSection(sec), title: "RFP " + sec.label } : { path: paths.rfp(), title: "RFP" };
}

export function locate(model, where, rfpFile) {
  const at = where.indexOf(" ");
  const file = at < 0 ? where : where.slice(0, at);
  const section = at < 0 ? "top" : where.slice(at + 1);
  if (file === rfpFile) return { where, ...rfpTarget(model, section) };
  const stem = basename(file, extname(file)).toLowerCase();
  const doc = model.docs.find((d) => d.name.toLowerCase() === stem || d.slug === stem);
  if (!doc) return { where, path: null, title: file + " " + section };
  const clause = parentAddresses(section).map((s) => doc.clauses.get(s)).find(Boolean);
  if (!clause) return { where, path: paths.doc(doc), title: doc.name };
  const title = clause.title && clause.title.split(" ").length <= 6 ? " · " + clause.title : "";
  return { where, path: paths.clause(doc, clause), title: doc.name + " " + clause.address + title };
}

const RANK = { OK: 0, DANGLING: 1, DUPLICATE: 2 };

export function mergeRows(scan) {
  const byId = new Map();
  for (const row of scan.rows) {
    const prev = byId.get(row.id);
    if (!prev) byId.set(row.id, { ...row, used: [...row.used], defined: [...row.defined] });
    else Object.assign(prev, { used: [...new Set([...prev.used, ...row.used])], defined: [...new Set([...prev.defined, ...row.defined])], status: RANK[row.status] > RANK[prev.status] ? row.status : prev.status });
  }
  for (const row of byId.values()) {
    const self = scan.self?.get(row.id) ?? [];
    const defined = new Set(splitWhere(row.defined));
    const own = new Set((scan.uses?.get(row.id) ?? []).filter((w) => !self.includes(w) && defined.has(w)));
    row.used = row.used.filter((w) => !own.has(w));
  }
  const kind = (id) => (/ §/.test(id) ? 2 : /^(Exhibit|Schedule) /.test(id) ? 1 : 0);
  return [...byId.values()].sort((x, y) => kind(x.id) - kind(y.id) || x.id.localeCompare(y.id, "en", { numeric: true }));
}

const useText = (scan, id, w) => scan.notes?.get(["self", id, w].join("\u0000")) ?? noteOf(scan.notes, { role: "use", id, where: w });

export function buildDefs(model, scan, { rfpFile }) {
  const items = mergeRows(scan).map((row) => ({
    id: row.id,
    fileId: fileId(row.id),
    status: row.status,
    group: groupOf(row.id),
    definitions: splitWhere(row.defined).map((w) => ({ ...locate(model, w, rfpFile), text: noteOf(scan.notes, { role: "def", id: row.id, where: w }) })),
    references: row.used.map((w) => ({ ...locate(model, w, rfpFile), text: useText(scan, row.id, w) })),
  }));
  const count = (status) => items.filter((i) => i.status === status).length;
  return { items, summary: { total: items.length, ok: count("OK"), dangling: count("DANGLING"), duplicate: count("DUPLICATE") } };
}
