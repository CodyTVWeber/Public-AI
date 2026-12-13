import { escapeHtml as h } from "../html.mjs";
import { BROWSE_SCRIPT } from "./browse-script.mjs";

export const REF_CSS = [
  ".browse-tools{position:sticky;top:2.6rem;z-index:5;background:var(--bg);padding:.5rem 0;border-bottom:1px solid var(--line)}",
  ".browse-tools input{width:100%;max-width:34rem;padding:.45rem .6rem;border:1px solid var(--line);border-radius:.4rem;font:inherit;background:var(--card);color:var(--fg)}",
  ".browse-tools .filters{margin:.4rem 0 0}.browse-tools .count{font-weight:700;margin-left:.4rem}",
  ".bi{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.65rem .85rem;margin:.6rem 0;scroll-margin-top:9rem}",
  ".bi.tier-hard{border-left:3px solid var(--hard)}.bi.tier-soft{border-left:3px solid var(--line)}",
  ".bi.rs-ok{border-left:3px solid var(--ok)}.bi.rs-dangling{border-left:3px solid var(--hard)}.bi.rs-duplicate{border-left:3px solid #b45309}",
  ".bi-head{display:flex;flex-wrap:wrap;gap:.2rem .7rem;align-items:baseline}.bi-head code{font-weight:700}.bi-label{font-weight:700}",
  ".bi-text{margin:.35rem 0;line-height:1.45}.bi-row{margin:.2rem 0;font-size:.9em}.bi-row b{color:var(--muted);font-weight:600;margin-right:.35rem}",
  ".bi-row a{margin-right:.7rem;white-space:nowrap}.bi-row a.cite{color:var(--hard)}.bi-row a.met{color:var(--ok)}.bi-row a.open{color:var(--hard)}",
  ".bi[hidden]{display:none!important}",
  ".rs{display:inline-block;font-size:.75em;font-weight:700;letter-spacing:.03em;padding:.1rem .45rem;border-radius:.3rem;border:1px solid currentColor}",
  ".rs-OK{color:var(--ok)}.rs-DANGLING{color:var(--hard)}.rs-DUPLICATE{color:#b45309}.ref-card{font-size:.85em;color:var(--muted)}",
  ".ref-loc{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.55rem .85rem;margin:.55rem 0}.ref-loc p{margin:.15rem 0}",
  ".ref-loc blockquote{margin:.35rem 0 0;line-height:1.45}.ref-loc mark{background:#fde68a;color:inherit;padding:0 .1em;border-radius:.15rem}",
  ".ref-note{border-left:3px solid var(--hard);padding:.4rem .8rem;background:var(--card)}",
].join("\n");

export const statusBadge = (status) => '<span class="rs rs-' + h(status) + '">' + h(status) + "</span>";

export function pills(group, options, allLabel) {
  return [["all", allLabel], ...options].map(([v, t], i) => '<button type="button" data-group="' + h(group) + '" data-filter="' + h(v) + '"' + (i ? "" : ' class="on"') + ">" + h(t) + "</button>").join("");
}

export function refBrowser({ title, intro, placeholder, groups, cards, lead = "" }) {
  const count = '<span class="count">Showing <span id="bn">' + cards.length + "</span> of " + cards.length + "</span>";
  return [
    "<h1>" + h(title) + "</h1>",
    '<p class="muted">' + h(intro) + "</p>",
    lead,
    '<div class="browse-tools"><input id="bq" type="search" placeholder="' + h(placeholder) + '" autocomplete="off" autofocus>',
    groups.map((g, i) => '<div class="filters">' + g + (i === groups.length - 1 ? count : "") + "</div>").join("") + "</div>",
    '<div id="bl">' + cards.join("\n") + "</div>",
    "<script>" + BROWSE_SCRIPT + "<\/script>",
  ].filter(Boolean).join("\n");
}

export function refCard({ anchor, cls, data, search, href, id, label, badges, text, rows }) {
  const attrs = ' id="' + h(anchor) + '"' + Object.entries(data).map(([k, v]) => " data-" + k + '="' + h(v) + '"').join("") + ' data-text="' + h(search.toLowerCase()) + '"';
  const head = '<div class="bi-head"><code><a href="' + h(href) + '">' + h(id) + "</a></code>" + (label ? '<span class="bi-label">' + h(label) + "</span>" : "") + " " + badges + "</div>";
  return '<article class="bi ' + cls + '"' + attrs + ">" + head + '<p class="bi-text">' + text + "</p>" + rows.map(([b, html]) => '<p class="bi-row"><b>' + h(b) + "</b>" + html + "</p>").join("") + "</article>";
}

export const refHead = ({ kind, id, badges = "", layer = "" }) => "<h1>" + h(kind) + " · <code>" + h(id) + "</code></h1>" + (badges ? "<p>" + badges + "</p>" : "") + (layer ? '<p class="layer">' + layer + "</p>" : "");

const escapeRe = (s) => s.replace(/[.*+?^$|()[\]{}\\]/g, "\\$&");

export function snippet(text, id, max = 320) {
  const clean = String(text ?? "").replace(/^[-*]\s+/, "");
  const at = Math.max(0, clean.indexOf(id));
  const start = clean.length > max ? Math.max(0, Math.min(at - 80, clean.length - max)) : 0;
  const cut = (start ? "… " : "") + clean.slice(start, start + max) + (start + max < clean.length ? " …" : "");
  return h(cut).replace(new RegExp("(?<![\\w-])(" + escapeRe(h(id)) + ")(?![\\w-])", "g"), "<mark>$1</mark>");
}

export function refLocation({ href, title, where, text, id }) {
  const link = href ? '<a href="' + h(href) + '">' + h(title) + "</a>" : '<span class="dangling">' + h(title) + "</span>";
  const quote = text ? "<blockquote>" + snippet(text, id) + "</blockquote>" : "";
  return '<div class="ref-loc"><p><strong>' + link + '</strong> <span class="muted">' + h(where) + "</span></p>" + quote + "</div>";
}
