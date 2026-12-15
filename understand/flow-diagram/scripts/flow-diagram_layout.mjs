export const COL_WIDTH = 230;
export const ROW_HEIGHT = 140;
export const MARGIN_X = 90;
export const TOP = 60;
const BOTTOM_PAD = 34;
const CLEARANCE = 12;
const ARROW_GAP = 3;
const PAIR_SHIFT = 9;
const PUSH = 0.8;
const HALF = {
  actor: [22, 34],
  service: [44, 44],
  db: [44, 36],
  saas: [64, 28],
};

export function layoutFlow(flow) {
  const layers = assignLayers(flow);
  const rows = assignRows(flow.nodes, layers);
  const maxRows = Math.max(...rows.counts);
  const placed = flow.nodes.map((node, i) => ({
    ...node,
    cx: MARGIN_X + layers[i] * COL_WIDTH,
    cy: ((maxRows - rows.counts[layers[i]]) / 2 + rows.index[i]) * ROW_HEIGHT,
  }));
  clearCrossings(placed, flow.edges);
  const top = Math.min(...placed.map((n) => n.cy - HALF[n.kind][1]));
  for (const node of placed) node.cy += TOP - top;
  const bottom = Math.max(...placed.map((n) => n.cy + HALF[n.kind][1]));
  return {
    nodes: placed,
    edges: placeEdges(flow.edges, placed),
    width: MARGIN_X * 2 + (rows.counts.length - 1) * COL_WIDTH,
    height: bottom + BOTTOM_PAD,
  };
}

function clearCrossings(nodes, edges) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (let pass = 0; pass < 4; pass++) {
    for (const { from, to } of edges) {
      const a = byId.get(from);
      const b = byId.get(to);
      for (const node of nodes) {
        if (node === a || node === b) continue;
        const side = sideOfSegment(node, a, b);
        if (Math.abs(side) < radiusOf(node) + CLEARANCE) node.cy += (side < 0 ? -1 : 1) * ROW_HEIGHT * PUSH;
      }
    }
  }
}

function sideOfSegment(node, a, b) {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const t = ((node.cx - a.cx) * dx + (node.cy - a.cy) * dy) / (dx * dx + dy * dy);
  if (t < 0 || t > 1) return Infinity;
  return ((node.cx - a.cx) * dy - (node.cy - a.cy) * dx) / Math.hypot(dx, dy) * -1;
}

function radiusOf(node) {
  return Math.max(...HALF[node.kind]);
}

function assignLayers(flow) {
  const layer = new Map([[flow.edges[0].from, 0]]);
  let changed = true;
  for (let pass = 0; changed && pass < flow.nodes.length; pass++) {
    changed = false;
    for (const { from, to } of flow.edges) {
      if (layer.has(from) && !layer.has(to)) {
        layer.set(to, layer.get(from) + 1);
        changed = true;
      }
    }
  }
  const minLayer = Math.min(...layer.values());
  return flow.nodes.map((n) => (layer.get(n.id) ?? minLayer) - minLayer);
}

function assignRows(nodes, layers) {
  const counts = Array(Math.max(...layers) + 1).fill(0);
  const index = layers.map((layer) => counts[layer]++);
  return { counts, index };
}

function placeEdges(edges, nodes) {
  const context = {
    byId: new Map(nodes.map((n) => [n.id, n])),
    pairs: new Set(edges.map((e) => `${e.from}>${e.to}`)),
  };
  return edges.map((edge, i) => lineFor({ ...edge, step: i + 1 }, context));
}

function lineFor(edge, { byId, pairs }) {
  const a = byId.get(edge.from);
  const b = byId.get(edge.to);
  const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
  const ux = (b.cx - a.cx) / dist;
  const uy = (b.cy - a.cy) / dist;
  const perp = upwardPerp(ux, uy);
  const paired = pairs.has(`${edge.to}>${edge.from}`);
  const shift = paired ? (edge.from < edge.to ? PAIR_SHIFT : -PAIR_SHIFT) : 0;
  const start = clipDistance(a, ux, uy) + ARROW_GAP;
  const end = dist - clipDistance(b, -ux, -uy) - ARROW_GAP;
  return {
    ...edge,
    x1: a.cx + ux * start + perp.x * shift,
    y1: a.cy + uy * start + perp.y * shift,
    x2: a.cx + ux * end + perp.x * shift,
    y2: a.cy + uy * end + perp.y * shift,
    perp,
    shift,
    paired,
  };
}

function upwardPerp(ux, uy) {
  const p = { x: uy, y: -ux };
  return p.y < 0 || (p.y === 0 && p.x > 0) ? p : { x: -p.x, y: -p.y };
}

function clipDistance(node, ux, uy) {
  const [hw, hh] = HALF[node.kind];
  if (node.kind === "service") return hw;
  const tx = ux === 0 ? Infinity : hw / Math.abs(ux);
  const ty = uy === 0 ? Infinity : hh / Math.abs(uy);
  return Math.min(tx, ty);
}
