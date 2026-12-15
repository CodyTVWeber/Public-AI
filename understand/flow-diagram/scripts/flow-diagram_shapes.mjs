import { ACTOR_LABEL_DROP, ACTOR_WRAP } from "./flow-diagram_bounds.mjs";
import { FONT, GAP, INK } from "./flow-diagram_style.mjs";
import { round as r, wrap, escapeXml } from "./flow-diagram_text.mjs";

export function nodeSvg(node) {
  return { actor: actorSvg, service: serviceSvg, db: dbSvg, saas: saasSvg }[node.kind](node);
}

export function gapTag(x, y) {
  return `<rect x="${r(x - TAG_WIDTH / 2)}" y="${r(y)}" width="${TAG_WIDTH}" height="${TAG_HEIGHT}" rx="3" fill="${GAP}"/><text x="${r(x)}" y="${r(y + 12)}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="bold" fill="#ffffff">GAP</text>`;
}

export function stickFigure({ cx, cy, k }) {
  const at = (dx, dy) => `${r(cx + dx * k)},${r(cy + dy * k)}`;
  const strokes = `M${at(0, -16)} V${r(cy + 8 * k)} M${at(-15, -8)} H${r(cx + 15 * k)} M${at(0, 8)} L${at(-12, 30)} M${at(0, 8)} L${at(12, 30)}`;
  return [
    `<circle cx="${r(cx)}" cy="${r(cy - 25 * k)}" r="${r(9 * k)}" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`,
    `<path d="${strokes}" stroke="${INK}" stroke-width="1.5" fill="none"/>`,
  ].join("\n");
}

function serviceSvg({ cx, cy, label }) {
  return `<circle cx="${r(cx)}" cy="${r(cy)}" r="44" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${textLines(label, centered({ x: cx, y: cy, width: 12 }))}`;
}

function saasSvg({ cx, cy, label }) {
  return `<rect x="${r(cx - 64)}" y="${r(cy - 28)}" width="128" height="56" rx="14" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${textLines(label, centered({ x: cx, y: cy, width: 18 }))}`;
}

function dbSvg({ cx, cy, label }) {
  const left = cx - 44;
  const top = cy - 26;
  const body = `M${r(left)},${r(top)} a44,10 0 0 1 88,0 v52 a44,10 0 0 1 -88,0 z`;
  const lid = `<ellipse cx="${r(cx)}" cy="${r(top)}" rx="44" ry="10" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`;
  return `<path d="${body}" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${lid}\n${textLines(label, centered({ x: cx, y: cy + 8, width: 14 }))}`;
}

function actorSvg({ cx, cy, label }) {
  return `${stickFigure({ cx, cy, k: 1 })}\n${textLines(label, { x: cx, y: cy + ACTOR_LABEL_DROP, spread: 0, width: ACTOR_WRAP })}`;
}

function textLines(label, at) {
  const lines = wrap(label, at.width);
  const first = at.y - (((lines.length - 1) * LINE_HEIGHT) / 2) * at.spread + TEXT_BASELINE;
  const tspans = lines.map((line, i) => `<tspan x="${r(at.x)}" y="${r(first + i * LINE_HEIGHT)}">${escapeXml(line)}</tspan>`);
  return `<text text-anchor="middle" font-family="${FONT}" font-size="13" fill="${INK}">${tspans.join("")}</text>`;
}

function centered({ x, y, width }) {
  return { x, y, spread: 1, width };
}

export const TAG_WIDTH = 36;
export const TAG_HEIGHT = 16;
const LINE_HEIGHT = 15;
const TEXT_BASELINE = 4;
