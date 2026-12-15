import { labelledLayout, EDGE_LINE } from "./flow-diagram_labels.mjs";
import { gapTag, nodeSvg, stickFigure } from "./flow-diagram_shapes.mjs";
import { FONT, INK, MANUAL } from "./flow-diagram_style.mjs";
import { escapeXml, round as r } from "./flow-diagram_text.mjs";

export function renderFlow(flow) {
  const laid = labelledLayout(flow);
  const width = Math.max(laid.width, LEGEND_WIDTH);
  const height = laid.height + LEGEND_HEIGHT;
  const body = [
    `<text x="24" y="32" font-family="${FONT}" font-size="18" font-weight="bold" fill="${INK}">${escapeXml(flow.title ?? flow.id)}</text>`,
    ...laid.edges.map((edge) => edgeSvg(edge, laid.blocks.get(edge))),
    ...laid.nodes.map((node) => linked(node, nodeSvg(node))),
    legendSvg(laid.height + 6),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(flow.title ?? flow.id)}">\n<rect width="100%" height="100%" fill="#ffffff"/>\n${defs()}\n${body.join("\n")}\n</svg>\n`;
}

function defs() {
  const head = (id, color) =>
    `<marker id="${id}" viewBox="0 0 9 7" refX="9" refY="3.5" markerWidth="9" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L9,3.5 L0,7 z" fill="${color}"/></marker>`;
  return `<defs>${head("arrow", INK)}${head("arrow-manual", MANUAL)}</defs>`;
}

function edgeSvg(edge, block) {
  const color = edge.manual ? MANUAL : INK;
  const dash = edge.manual ? ` stroke-dasharray="${DASH}"` : "";
  const marker = edge.manual ? "arrow-manual" : "arrow";
  const line = `<line x1="${r(edge.x1)}" y1="${r(edge.y1)}" x2="${r(edge.x2)}" y2="${r(edge.y2)}" stroke="${color}" stroke-width="1.2"${dash} marker-end="url(#${marker})"/>`;
  return linked(edge, `${line}${hitLine(edge)}\n${edgeLabelSvg(edge, block)}`);
}

function linked(item, inner) {
  if (!item.ref && !item.href) return inner;
  const ref = item.ref ? ` data-ref="${escapeXml(item.ref)}"` : "";
  const group = `<g${ref}>\n${inner}\n</g>`;
  return item.href ? `<a href="${escapeXml(item.href)}">${group}</a>` : group;
}

function hitLine(edge) {
  if (!edge.ref && !edge.href) return "";
  return `\n<line x1="${r(edge.x1)}" y1="${r(edge.y1)}" x2="${r(edge.x2)}" y2="${r(edge.y2)}" stroke="#ffffff" stroke-opacity="0" stroke-width="14" pointer-events="stroke"/>`;
}

function edgeLabelSvg(edge, block) {
  const top = block.textY - ((block.lines.length - 1) * EDGE_LINE) / 2 + 4;
  const tspans = block.lines.map((line, i) => {
    const step = i === 0 ? `<tspan font-weight="bold">${edge.step}</tspan> ` : "";
    return `<tspan x="${r(block.x)}" y="${r(top + i * EDGE_LINE)}">${step}${escapeXml(line)}</tspan>`;
  });
  const text = `<text text-anchor="middle" font-family="${FONT}" font-size="12" fill="${edge.manual ? MANUAL_TEXT : INK}" stroke="#ffffff" stroke-width="4" paint-order="stroke">${tspans.join("")}</text>`;
  return block.tagY === null ? text : `${text}\n${gapTag(block.x, block.tagY)}`;
}

function legendSvg(y) {
  const items = [
    ["actor", (x) => stickFigure({ cx: x + LEGEND_FIGURE_X, cy: y + LEGEND_FIGURE_Y, k: LEGEND_FIGURE_SCALE }), "Person"],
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

const LEGEND_WIDTH = 940;
const LEGEND_HEIGHT = 56;
const DASH = "6 4";
const LEGEND_FIGURE_SCALE = 0.45;
const LEGEND_FIGURE_X = 10;
const LEGEND_FIGURE_Y = 12;
const MANUAL_TEXT = "#a85a00";
