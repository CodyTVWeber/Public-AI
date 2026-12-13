import { escapeHtml as h } from "../html.mjs";
import { labelOf } from "./docs.mjs";
import { stateKind } from "./model.mjs";
import { skinToggle } from "./skins.mjs";
import { companionBar } from "./companion.mjs";
import { THEME_FILE, themeLink } from "./theme.mjs";

export { h };
export const prefix = (depth) => "../".repeat(depth);

export const paths = {
  index: () => "index.html",
  browse: () => "browse.html",
  defs: (id) => `defs.html${id ? `#${id}` : ""}`,
  def: (item) => `def/${item.fileId}.html`,
  matrix: (id) => `matrix.html${id ? `#${id}` : ""}`,
  rfp: (id) => `rfp.html${id ? `#${id}` : ""}`,
  rfpSection: (section) => `rfp.html#sec-${section.slug}`,
  xref: (item) => `xref/${item.fileId}.html`,
  doc: (doc, anchor) => `contracts/${doc.slug}.html${anchor ? `#${anchor}` : ""}`,
  clause: (doc, clause) => `contracts/${doc.slug}.html#${clause.anchor}`,
  sub: (sp) => `contracts/${sp.file}`,
};

export const a = (depth, path, html, cls) => `<a href="${h(prefix(depth) + path)}"${cls ? ` class="${cls}"` : ""}>${html}</a>`;

export const navEntries = (depth) => (model) => [
  { href: prefix(depth) + paths.index(), label: "Library" },
  { href: prefix(depth) + paths.rfp(), label: "Full RFP" },
  ...model.docs.map((d) => ({ href: prefix(depth) + paths.doc(d), label: d.name })),
  { href: prefix(depth) + paths.browse(), label: "Requirements refs" },
  ...(model.defs ? [{ href: prefix(depth) + paths.defs(), label: "Definition refs" }] : []),
  { href: prefix(depth) + paths.matrix(), label: "Requirements matrix", quiet: true },
];

export function page({ depth, title, body, model, crumbs = [], wide = false, bodyClass = "", skin = null, skinKey = null, pdf = null }) {
  const nav = navEntries(depth)(model).map((n) => `<a href="${h(n.href)}"${n.quiet ? ' class="nav-x"' : ""}>${h(n.label)}</a>`);
  const tog = skinKey ? `<span class="nav-skin">${skinToggle(skinKey, skin)}${companionBar(pdf)}</span>` : "";
  const classes = [`mk-${model.marker ?? "c"}`, skin ? `skin-${skin}` : "", bodyClass].filter(Boolean).join(" ");
  const trail = crumbs.length ? `<p class="crumbs">${crumbs.join(" › ")}</p>` : "";
  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${h(title)}</title><link rel="stylesheet" href="${prefix(depth)}style.css">${themeLink(model.theme ? prefix(depth) + THEME_FILE : null)}</head>`,
    `<body class="${classes}"><nav class="top">${nav.join("")}${tog}</nav><main${wide ? ' class="wide"' : ""}>${trail}${body}</main></body></html>`,
  ].join("\n");
}

export function scoreText(item) {
  if (item.tier !== "soft") return "";
  return item.score?.scored ? `${item.score.score}/10` : "0/10 (unscored)";
}

export const TIER_LABEL = { hard: "Hard requirement", soft: "Soft requirement" };
export const tierLabel = (item) => TIER_LABEL[item.tier === "soft" ? "soft" : "hard"];

export function badge(item) {
  if (item.tier === "soft") return `<span class="badge soft" title="Soft requirement: optional or permitted (may), scored 0-10">Soft requirement ${scoreText(item)}</span>`;
  return '<span class="badge hard" title="Hard requirement: mandatory (must, shall, required)">Hard requirement</span>';
}

const STATE_LABEL = { linked: "✓ met", waived: "n/a", unlinked: "open" };
const LINK_LABEL = { covered: "✓ met", na: "n/a" };

export function stateBadge(item) {
  const kind = stateKind(item.state);
  return `<span class="state st-${h(kind)}" title="${h(item.state)}">${STATE_LABEL[kind] ?? h(kind)}</span>`;
}

export const linkStatus = (status) => `<span class="ls ls-${h(status)}" title="${h(status)}">${LINK_LABEL[status] ?? h(status)}</span>`;

export function waiverHtml(waiver) {
  if (!waiver) return "";
  return `<p class="waiver"><strong>Waiver (${h(waiver.status)}):</strong> ${h(waiver.rationale ?? "")}</p>`;
}

export const clauseLabel = (link) => `${h(link.doc)} ${link.clause ? h(labelOf(link.clause)) : h(link.address)}`;

export function clauseLink(depth, model, link) {
  if (!link.clause) return `<span class="dangling">${clauseLabel(link)} (missing address)</span>`;
  const doc = model.docMap.get(link.doc);
  const subs = (doc.subpages ?? []).filter((sp) => sp.address === link.clause.address).map((sp) => " " + a(depth, paths.sub(sp), h(sp.name) + " page", "sub"));
  return a(depth, paths.clause(doc, link.clause), clauseLabel(link), "fwd") + subs.join("");
}

export const reqText = (req) => `${req.lead_in ? `<span class="lead">${h(req.lead_in)}</span> ` : ""}${h(req.text)}`;
