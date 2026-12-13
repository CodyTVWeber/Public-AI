import { a, h, page, paths } from "./layout.mjs";
import { backrefsOf } from "./model.mjs";
import { labelOf, renderBody } from "./docs.mjs";
import { markerHtml } from "./markers.mjs";
import { viewToolbar } from "./view.mjs";
import { skinOf } from "./skins.mjs";
import { requirementGloss } from "./labels.mjs";

const DEPTH = 1;

export function renderContract(model, doc) {
  const entries = doc.pages.map((p) => ({ value: p.slug, target: p.clauses[0].anchor, label: labelOf(p.clauses[0]) }));
  const body = [
    "<h1>" + h(doc.name) + " · " + h(doc.title) + "</h1>",
    viewToolbar(entries),
    '<div class="legal doc-body">' + renderBody(doc.intro),
    ...doc.pages.map((p) => '<div class="doc-sec" data-sec="' + h(p.slug) + '">' + p.clauses.map((c) => clauseSection(model, c)).join("\n") + "</div>"),
    "</div>",
  ];
  return page({ depth: DEPTH, title: doc.name + " " + doc.title, body: body.join("\n"), model, crumbs: [a(DEPTH, paths.index(), "Library"), h(doc.name)], skin: skinOf(model, doc.name, "legal"), skinKey: doc.name, pdf: model.pdf ? doc.slug + ".pdf" : null });
}

function clauseSection(model, clause) {
  const heading = clause.title ? "<h" + clause.level + ">" + h((clause.shown + " " + clause.title).trim()) + "</h" + clause.level + ">" : "";
  const text = renderBody(clause.body, clause.title ? "" : clause.shown);
  const marker = clauseMarker(model, clause, DEPTH);
  const placed = marker && text.endsWith("</p>") ? text.slice(0, -4) + marker + "</p>" : text + (marker ? '<p class="xr-line">' + marker + "</p>" : "");
  return '<section class="clause" id="' + h(clause.anchor) + '">' + heading + placed + "</section>";
}

export function clauseMarker(model, clause, depth) {
  const seen = new Set();
  const links = [];
  for (const { item } of backrefsOf(model, clause)) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    links.push({ href: "../".repeat(depth) + paths.xref(item), id: item.id.replace(/^RFP-/, ""), gloss: requirementGloss(item.req, model.labels?.requirements), title: item.id, kind: item.state === "linked" ? "met" : item.tier === "hard" ? "hard" : "soft" });
  }
  return markerHtml(links);
}
