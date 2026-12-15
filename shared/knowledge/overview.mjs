import { escapeHtml as h } from "./html.mjs";

export const badge = (text, tone = "quiet") => '<span class="badge ' + h(tone) + '">' + h(text) + "</span>";

export const emptyState = (text) => '<p class="empty">' + h(text) + "</p>";

export function statTiles(items) {
  const tile = ({ value, label, href }) => {
    const body = "<b>" + h(value) + "</b><span>" + h(label) + "</span>";
    return href ? '<a class="stat" href="' + h(href) + '">' + body + "</a>" : '<div class="stat">' + body + "</div>";
  };
  return '<div class="stats">' + items.map(tile).join("") + "</div>";
}

export function entryCards(items) {
  const card = ({ kicker, title, excerpt, href, cta = "Open" }) =>
    '<a class="entry" href="' + h(href) + '"><span class="kicker">' + h(kicker) + "</span><strong>" + h(title) + '</strong><span class="excerpt">' + h(excerpt) + '</span><span class="go">' + h(cta) + " &rarr;</span></a>";
  return '<div class="entries">' + items.map(card).join("") + "</div>";
}

const link = (item) => '<a class="chip" href="' + h(item.href) + '"' + (item.title ? ' title="' + h(item.title) + '"' : "") + ">" + h(item.label) + "</a>";

function head(col) {
  const inner = col.href ? '<a href="' + h(col.href) + '">' + h(col.label) + "</a>" : h(col.label);
  return '<th class="' + (col.vertical ? "col" : "") + '"' + (col.title ? ' title="' + h(col.title) + '"' : "") + ">" + inner + "</th>";
}

function cell(items, tone = "") {
  if (!items.length) return '<td class="zero" data-count="0">&middot;</td>';
  return '<td class="hit ' + h(tone) + '" data-count="' + items.length + '">' + items.map(link).join("") + "</td>";
}

function row(r, cols, totals) {
  const label = r.href ? '<a href="' + h(r.href) + '">' + h(r.label) + "</a>" : h(r.label);
  const total = totals ? '<td class="total">' + r.cells.reduce((n, c) => n + c.length, 0) + "</td>" : "";
  return '<tr><th class="row">' + label + "</th>" + r.cells.map((c, i) => cell(c, cols[i].tone)).join("") + total + "</tr>";
}

export function matrixTable({ title, corner = "", cols, rows, totals = false }) {
  const heads = cols.map(head).join("") + (totals ? "<th>Total</th>" : "");
  const body = rows.map((r) => row(r, cols, totals)).join("");
  return "<h2>" + h(title) + '</h2><div class="table-wrap"><table class="matrix"><thead><tr><th>' + h(corner) + "</th>" + heads + "</tr></thead><tbody>" + body + "</tbody></table></div>";
}
