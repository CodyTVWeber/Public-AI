import { a, badge, tierLabel, clauseLink, h, linkStatus, page, paths, reqText, stateBadge, waiverHtml } from "./layout.mjs";
import { plainText } from "./docs.mjs";
import { refHead } from "../../../../shared/knowledge/ref-ui.mjs";

const DEPTH = 1;
const EXCERPT = 420;

export function renderXref(model, item) {
  const cited = item.cites.map((c) => a(DEPTH, paths.rfp(c.anchor), `← RFP ${h(c.sectionInfo?.label ?? c.section)} · ${h(c.anchor)}`, "back"));
  const back = [...cited, a(DEPTH, paths.matrix(item.id), "index row", "mx")].join(" · ");
  const citedNote = item.cites.length > 1 ? `<p class="cites">Cited in ${item.cites.length} RFP sections</p>` : "";
  const body = [
    refHead({ kind: "Requirements Reference", id: item.id, layer: `RFP ${tierLabel(item).toLowerCase()} → <strong>requirements reference</strong> → contract clause` }),
    `<section class="req tier-${item.tier}"><h2>RFP ${tierLabel(item).toLowerCase()}</h2>`,
    `<p>${badge(item)} ${stateBadge(item)}</p>`,
    `<p class="text">${reqText(item.req)}</p>${citedNote}<p>${back}</p></section>`,
    `<section><h2>Coverage (${item.links.length} link${item.links.length === 1 ? "" : "s"})</h2>`,
    item.links.map((link) => linkCard(model, link)).join("\n") || '<p class="muted">No contract links.</p>',
    waiverHtml(item.waiver),
    acceptance(item),
    "</section>",
  ];
  const crumbs = [a(DEPTH, paths.index(), "Dashboard"), a(DEPTH, paths.rfpSection(item.section), h(item.section.id)), h(item.id)];
  return page({ depth: DEPTH, title: `Requirements Reference ${item.id}`, body: body.join("\n"), model, crumbs });
}

function linkCard(model, link) {
  const text = link.clause ? plainText(link.clause.body) : "";
  const quote = text ? `<blockquote>${h(text.length > EXCERPT ? `${text.slice(0, EXCERPT)} …` : text)}</blockquote>` : "";
  return [
    '<div class="card">',
    `<p>${linkStatus(link.status)} <strong>${clauseLink(DEPTH, model, link)}</strong> →</p>`,
    `<p class="comment">${h(link.commentary ?? "")}</p>`,
    quote,
    "</div>",
  ].join("\n");
}

function acceptance(item) {
  const criterion = item.entry?.acceptance?.criterion;
  return criterion ? `<p class="muted">Acceptance criterion: ${h(criterion)}</p>` : "";
}
