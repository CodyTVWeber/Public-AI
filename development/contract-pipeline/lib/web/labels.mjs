const STOP_LEAD = /^(the |a |an )/i;
const MAX_WORDS = 3;
const SMALL = new Set(["and", "of", "the", "for", "to", "in", "a"]);

const words = (text) => String(text ?? "").trim().split(/\s+/).filter(Boolean);

const numberedShown = (shown) => (/^\d/.test(shown) ? "§" + shown.replace(/\.$/, "") : shown);

export function refId(docName, clause) {
  const shown = numberedShown(clause.shown || clause.address);
  return shown.startsWith(docName) ? shown : (docName + " " + shown).trim();
}

export const clauseKey = (docName, address) => docName + ":" + address;

export function titleLabel(title) {
  const head = String(title ?? "").split(/\s*[;:—]\s*|\s+\(/)[0].trim().replace(STOP_LEAD, "");
  const list = words(head);
  return list.length > 0 && list.length <= MAX_WORDS ? head : "";
}

function parentTitle(doc, clause) {
  const list = [...doc.clauses.values()];
  for (let i = list.indexOf(clause) - 1; i >= 0; i -= 1) if (list[i].level <= 2 && list[i].title) return list[i];
  return null;
}

export function clauseGloss(doc, clause, overrides = {}) {
  const explicit = overrides[clauseKey(doc.name, clause.address)];
  if (explicit) return explicit;
  const sub = (doc.subpages ?? []).find((sp) => sp.own && sp.address === clause.address && sp.title);
  const own = titleLabel(sub?.title ?? clause.title);
  if (own) return own;
  if (sub?.title || clause.title) return "";
  const parent = parentTitle(doc, clause);
  const up = parent ? overrides[clauseKey(doc.name, parent.address)] ?? titleLabel(parent.title) : "";
  return up;
}

export const requirementGloss = (req, overrides = {}) => req.short_label ?? overrides[req.id] ?? "";
