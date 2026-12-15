import { layoutFlow } from "./flow-diagram_layout.mjs";

const FONT = "Helvetica, Arial, sans-serif";
const INK = "#000000";
const MANUAL = "#e67e00";
const GAP = "#d62828";
const LEGEND_WIDTH = 940;
const LEGEND_HEIGHT = 56;
const LINE_HEIGHT = 15;
const TEXT_BASELINE = 4;
const ACTOR_LABEL_DROP = 50;
const DASH = "6 4";

export function renderFlow(flow) {
  const laid = layoutFlow(flow);
  const width = Math.max(laid.width, LEGEND_WIDTH);
  const height = laid.height + LEGEND_HEIGHT;
  const body = [
    `<text x="24" y="32" font-family="${FONT}" font-size="18" font-weight="bold" fill="${INK}">${escapeXml(flow.title ?? flow.id)}</text>`,
    ...laid.edges.map(edgeSvg),
    ...laid.nodes.map(nodeSvg),
    legendSvg(laid.height + 6),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(flow.title ?? flow.id)}">\n<rect width="100%" height="100%" fill="#ffffff"/>\n${defs()}\n${body.join("\n")}\n</svg>\n`;
}

export function renderHtml(spec, svgs) {
  const sections = svgs.map((svg, i) => `<section>\n${svg}</section>`);
  const title = escapeXml(spec.title ?? "Flows");
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<style>body{margin:24px;background:#ffffff;color:#000000;font-family:${FONT}}h1{font-size:22px}section{margin:0 0 28px;overflow-x:auto}</style>\n</head>\n<body>\n<h1>${title}</h1>\n${sections.join("\n")}\n</body>\n</html>\n`;
}

export function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function wrap(label, width) {
  const lines = [];
  let line = "";
  for (const word of label.split(/\s+/)) {
    const pieces = word.match(new RegExp(`.{1,${width}}`, "g")) ?? [""];
    for (const piece of pieces) {
      if (line && (line + " " + piece).length > width) {
        lines.push(line);
        line = piece;
      } else {
        line = line ? `${line} ${piece}` : piece;
      }
    }
  }
  return [...lines, line];
}

function defs() {
  const head = (id, color) =>
    `<marker id="${id}" viewBox="0 0 9 7" refX="9" refY="3.5" markerWidth="9" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L9,3.5 L0,7 z" fill="${color}"/></marker>`;
  return `<defs>${head("arrow", INK)}${head("arrow-manual", MANUAL)}</defs>`;
}

function edgeSvg(edge) {
  const color = edge.manual ? MANUAL : INK;
  const dash = edge.manual ? ` stroke-dasharray="${DASH}"` : "";
  const marker = edge.manual ? "arrow-manual" : "arrow";
  const line = `<line x1="${r(edge.x1)}" y1="${r(edge.y1)}" x2="${r(edge.x2)}" y2="${r(edge.y2)}" stroke="${color}" stroke-width="1.2"${dash} marker-end="url(#${marker})"/>`;
  return `${line}\n${edgeLabelSvg(edge, color)}`;
}

function edgeLabelSvg(edge, color) {
  const halfWidth = ((edge.label.length + 2) * 6.3) / 2;
  const lift = 8 + halfWidth * Math.abs(edge.perp.x) + 8 * Math.abs(edge.perp.y) + Math.abs(edge.shift);
  const side = edge.paired ? Math.sign(edge.shift) : 1;
  const x = (edge.x1 + edge.x2) / 2 + edge.perp.x * lift * side;
  const y = (edge.y1 + edge.y2) / 2 + edge.perp.y * lift * side;
  const text = `<text x="${r(x)}" y="${r(y + 4)}" text-anchor="middle" font-family="${FONT}" font-size="12" fill="${color === MANUAL ? "#a85a00" : INK}" stroke="#ffffff" stroke-width="4" paint-order="stroke"><tspan font-weight="bold">${edge.step}</tspan> ${escapeXml(edge.label)}</text>`;
  return edge.gap ? `${text}\n${gapTag(x, y + 10)}` : text;
}

function gapTag(x, y) {
  return `<rect x="${r(x - 18)}" y="${r(y)}" width="36" height="16" rx="3" fill="${GAP}"/><text x="${r(x)}" y="${r(y + 12)}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="bold" fill="#ffffff">GAP</text>`;
}

function nodeSvg(node) {
  return { actor: actorSvg, service: serviceSvg, db: dbSvg, saas: saasSvg }[node.kind](node);
}

function serviceSvg({ cx, cy, label }) {
  return `<circle cx="${r(cx)}" cy="${r(cy)}" r="44" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${textLines(label, centered(cx, cy), 12)}`;
}

function saasSvg({ cx, cy, label }) {
  return `<rect x="${r(cx - 64)}" y="${r(cy - 28)}" width="128" height="56" rx="14" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${textLines(label, centered(cx, cy), 18)}`;
}

function dbSvg({ cx, cy, label }) {
  const left = cx - 44;
  const top = cy - 26;
  const body = `M${r(left)},${r(top)} a44,10 0 0 1 88,0 v52 a44,10 0 0 1 -88,0 z`;
  const lid = `<ellipse cx="${r(cx)}" cy="${r(top)}" rx="44" ry="10" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`;
  return `<path d="${body}" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>\n${lid}\n${textLines(label, centered(cx, cy + 8), 14)}`;
}

function actorSvg({ cx, cy, label }) {
  return `${stickFigure(cx, cy, 1)}\n${textLines(label, { x: cx, y: cy + ACTOR_LABEL_DROP, spread: 0 }, 16)}`;
}

function stickFigure(cx, cy, k) {
  const at = (dx, dy) => `${r(cx + dx * k)},${r(cy + dy * k)}`;
  const strokes = `M${at(0, -16)} V${r(cy + 8 * k)} M${at(-15, -8)} H${r(cx + 15 * k)} M${at(0, 8)} L${at(-12, 30)} M${at(0, 8)} L${at(12, 30)}`;
  return [
    `<circle cx="${r(cx)}" cy="${r(cy - 25 * k)}" r="${r(9 * k)}" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`,
    `<path d="${strokes}" stroke="${INK}" stroke-width="1.5" fill="none"/>`,
  ].join("\n");
}

function textLines(label, at, width) {
  const lines = wrap(label, width);
  const first = at.y - (((lines.length - 1) * LINE_HEIGHT) / 2) * at.spread + TEXT_BASELINE;
  const tspans = lines.map((line, i) => `<tspan x="${r(at.x)}" y="${r(first + i * LINE_HEIGHT)}">${escapeXml(line)}</tspan>`);
  return `<text text-anchor="middle" font-family="${FONT}" font-size="13" fill="${INK}">${tspans.join("")}</text>`;
}

function centered(x, y) {
  return { x, y, spread: 1 };
}

function legendSvg(y) {
  const items = [
    ["actor", (x) => stickFigure(x + 10, y + 12, 0.45), "Person"],
    ["service", (x) => `<circle cx="${x + 10}" cy="${y + 14}" r="10" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`, "App or service"],
    ["db", (x) => `<path d="M${x},${y + 8} a10,4 0 0 1 20,0 v14 a10,4 0 0 1 -20,0 z" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`, "Database"],
    ["saas", (x) => `<rect x="${x - 6}" y="${y + 5}" width="32" height="18" rx="6" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>`, "External SaaS"],
    ["auto", (x) => `<line x1="${x - 6}" y1="${y + 14}" x2="${x + 26}" y2="${y + 14}" stroke="${INK}" stroke-width="1.2" marker-end="url(#arrow)"/>`, "Automated step"],
    ["manual", (x) => `<line x1="${x - 6}" y1="${y + 14}" x2="${x + 26}" y2="${y + 14}" stroke="${MANUAL}" stroke-width="1.2" stroke-dasharray="${DASH}" marker-end="url(#arrow-manual)"/>`, "Manual step"],
    ["gap", (x) => gapTag(x + 10, y + 6), "Missing or unowned"],
  ];
  const cells = items.map(([, icon, text], i) => {
    const x = 30 + i * 125;
    return `${icon(x)}\n<text x="${x + 32}" y="${y + 18}" font-family="${FONT}" font-size="11" fill="${INK}">${text}</text>`;
  });
  return `<g>${cells.join("\n")}</g>`;
}

function r(n) {
  return Math.round(n * 10) / 10;
}
