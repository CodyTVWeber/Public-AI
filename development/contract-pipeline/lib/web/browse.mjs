import { a, h, page, paths, tierLabel } from "./layout.mjs";
import { clauseGloss, refId, requirementGloss } from "./labels.mjs";
import { stateKind } from "./model.mjs";
import { pills, refBrowser, refCard } from "../../../../shared/knowledge/ref-ui.mjs";

const gloss = (text) => (text ? " · " + h(text) : "");

function citeLinks(item) {
  return item.cites.map((c) => {
    const sec = c.sectionInfo;
    const name = sec?.number ? "RFP §" + sec.number : "RFP " + c.section;
    return '<a class="cite" href="' + h(paths.rfp(c.anchor)) + '" title="' + h(sec?.label ?? c.section) + '">' + h(name) + (c.subsection ? " " + h(c.subsection.replace(/^S0*/, "")) : "") + "</a>";
  }).join("");
}

function contractLinks(model, item) {
  const links = item.links.filter((l) => l.clause).map((l) => {
    const doc = model.docMap.get(l.doc);
    const id = refId(l.doc, l.clause);
    const text = h(id) + gloss(clauseGloss(doc, l.clause, model.labels?.clauses));
    return '<a class="met" href="' + h(paths.clause(doc, l.clause)) + '">' + text + "</a>";
  });
  if (links.length) return links.join("");
  return '<span class="muted">' + h(item.waiver ? "waived: " + item.waiver.status : "no contract clause") + "</span>";
}

function blob(model, item, label) {
  const clauses = item.links.filter((l) => l.clause).map((l) => refId(l.doc, l.clause) + " " + clauseGloss(model.docMap.get(l.doc), l.clause, model.labels?.clauses));
  const cites = item.cites.map((c) => (c.sectionInfo?.label ?? c.section) + " rfp " + c.section + " " + (c.subsection ?? ""));
  return [item.id, label, tierLabel(item), item.req.text, ...cites, ...item.links.map((l) => l.doc), ...clauses].join(" ");
}

function itemHtml(model, item) {
  const label = requirementGloss(item.req, model.labels?.requirements);
  const docs = [...new Set(["RFP", ...item.links.map((l) => l.doc)])];
  return refCard({
    anchor: "ref-" + item.id, cls: "tier-" + item.tier, data: { tier: item.tier, state: stateKind(item.state), docs: docs.join(" ") },
    search: blob(model, item, label), href: paths.xref(item), id: item.id, label, badges: "<span>" + tierBadge(item) + "</span> " + stateSpan(item),
    text: h(item.req.text), rows: [["Cited in", citeLinks(item)], ["Fulfilled by", contractLinks(model, item)]],
  });
}

const tierBadge = (item) => '<span class="badge ' + item.tier + '">' + h(tierLabel(item)) + "</span>";
const stateSpan = (item) => '<span class="state st-' + h(stateKind(item.state)) + '">' + (stateKind(item.state) === "linked" ? "✓ met" : stateKind(item.state) === "waived" ? "n/a" : "open") + "</span>";

export function renderBrowse(model) {
  const docNames = ["RFP", ...model.docs.map((d) => d.name)];
  const body = refBrowser({
    title: "Requirements References Browser",
    intro: "Every hard and soft requirement, the RFP sections that cite it and the contract clauses that fulfill it.",
    placeholder: "Search ID, label, text, RFP section, contract or clause",
    groups: [pills("tier", [["hard", "Hard requirements"], ["soft", "Soft requirements"]], "All"), pills("docs", docNames.map((n) => [n, n]), "All docs")],
    cards: model.items.map((item) => itemHtml(model, item)),
  });
  return page({ depth: 0, title: "Requirements References Browser", body, model, bodyClass: "browse-page" });
}
