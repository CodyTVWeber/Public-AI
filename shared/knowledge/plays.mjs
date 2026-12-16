import { escapeHtml as h } from "./html.mjs";
import { badge } from "./overview.mjs";
import { todoItems } from "./resolution.mjs";

export const byMethod = (table) => (item) => table[item.method.id]?.(item) ?? [];

function addToPlay(map, item, group) {
  const key = item.method.id + "|" + group.kind + "/" + group.id;
  const play = map.get(key) ?? { method: item.method, group, items: [], gaps: [] };
  play.items.push(item);
  if (!play.gaps.some((g) => g.id === item.gap.id)) play.gaps.push(item.gap);
  map.set(key, play);
}

const byRankThenCount = (a, b) => a.method.rank - b.method.rank || b.count - a.count || a.group.label.localeCompare(b.group.label);

export function plays(model, { groupBy, gapLabel }) {
  const items = todoItems({ methods: model.methods, gaps: model.gaps, gapLabel });
  const map = new Map();
  for (const item of items) for (const group of groupBy(item)) addToPlay(map, item, group);
  return [...map.values()].map((p) => ({ ...p, count: p.gaps.length })).sort(byRankThenCount);
}

export const topPlays = (list, { limit = 12, minCount = 2 } = {}) => list.filter((p) => p.count >= minCount).slice(0, limit);

const defaultTitle = (play) => play.method.label + ": " + play.group.label;

const gapsLabel = (count) => count + (count === 1 ? " gap" : " gaps");

function cardHtml(play, links, title) {
  const gaps = play.gaps.map((g) => '<li><a class="tchip gap" href="' + h(links.gap(g)) + '">' + h(g.label) + "</a></li>").join("");
  const group = '<a class="tchip owner" href="' + h(links.group(play.group)) + '">' + h(play.group.label) + "</a>";
  const head = '<span class="ptitle">' + h(title(play)) + "</span>" + badge(gapsLabel(play.count), "quiet");
  return '<details class="play" data-method="' + h(play.method.id) + '"><summary>' + head + '</summary><div class="pbody">' + group + '<ul class="pgaps">' + gaps + "</ul></div></details>";
}

export function playsHtml({ plays: list, links, title = defaultTitle, ...options }) {
  const cards = topPlays(list, options).map((p) => cardHtml(p, links, title)).join("");
  return cards ? '<section class="plays"><h2>Plays</h2><p class="lede">One action that would close, or partly close, many gaps.</p>' + cards + "</section>" : "";
}

export function playsBlocks({ plays: list, ref, title = defaultTitle, ...options }) {
  const line = (p) => "- " + title(p) + " (" + gapsLabel(p.count) + "): " + p.gaps.map((g) => ref("gap", g)).join(", ");
  const top = topPlays(list, options);
  return top.length ? [{ t: "h", level: 2, text: "Plays" }, { t: "p", text: top.map(line).join("\n") }] : [];
}

export const PLAYS_CSS = `
.play{border:1px solid var(--line);border-radius:10px;background:var(--card);margin:8px 0}
.play summary{display:flex;gap:10px;align-items:center;padding:10px 14px;cursor:pointer;list-style:none}
.play summary::-webkit-details-marker{display:none}
.play[open] summary{border-bottom:1px solid var(--line)}
.ptitle{font-weight:600;color:var(--fg)}
.pbody{padding:10px 14px;display:flex;flex-direction:column;gap:8px}
.pgaps{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
`;
