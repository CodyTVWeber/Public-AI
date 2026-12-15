import { HALF } from "./flow-diagram_bounds.mjs";

export const COL_WIDTH = 250;
export const ROW_HEIGHT = 140;
export const MARGIN_X = 90;
export const TOP = 60;
const BOTTOM_PAD = 34;
const CLEARANCE = 12;
const ARROW_GAP = 3;
const PARALLEL_GAP = 18;
const PUSH = 0.8;
const CROSSING_PASSES = 4;

export function layoutFlow(flow, stretch = { col: 1, row: 1 }) {
  const colWidth = COL_WIDTH * stretch.col;
  const rowHeight = ROW_HEIGHT * stretch.row;
  const layers = assignLayers(flow);
  const rows = assignRows(flow, layers);
  const placed = gridNodes(flow, { layers, rows, colWidth, rowHeight });
  clearCrossings(placed, { edges: flow.edges, rowHeight });
  const top = Math.min(...placed.map((n) => n.cy - HALF[n.kind][1]));
  for (const node of placed) node.cy += TOP - top;
  const bottom = Math.max(...placed.map((n) => n.cy + HALF[n.kind][1]));
  return {
    nodes: placed,
    edges: placeEdges(flow.edges, placed),
    width: MARGIN_X * 2 + (rows.counts.length - 1) * colWidth,
    height: bottom + BOTTOM_PAD,
  };
}

export function assignLayers(flow) {
  const layer = new Map([[flow.edges[0].from, 0]]);
  spread(flow.edges, layer);
  for (let next = unplaced(flow, layer); next; next = unplaced(flow, layer)) {
    const target = flow.edges.find((e) => e.from === next.id && layer.has(e.to));
    layer.set(next.id, target ? layer.get(target.to) - 1 : 0);
    spread(flow.edges, layer);
  }
  const minLayer = Math.min(...layer.values());
  return flow.nodes.map((n) => layer.get(n.id) - minLayer);
}

function unplaced(flow, layer) {
  const rest = flow.nodes.filter((n) => !layer.has(n.id));
  return rest.find((n) => flow.edges.some((e) => e.from === n.id && layer.has(e.to))) ?? rest[0];
}

function spread(edges, layer) {
  for (let changed = true; changed; ) {
    changed = false;
    for (const { from, to } of edges) {
      if (layer.has(from) && !layer.has(to)) {
        layer.set(to, layer.get(from) + 1);
        changed = true;
      }
    }
  }
}

function assignRows(flow, layers) {
  const counts = Array(Math.max(...layers) + 1).fill(0);
  layers.forEach((layer) => counts[layer]++);
  const pos = layers.map(() => 0);
  const indexOf = new Map(flow.nodes.map((n, i) => [n.id, i]));
  counts.forEach((count, layer) => {
    const group = layers.flatMap((l, i) => (l === layer ? [i] : []));
    const earlier = (i) => earlierNeighbors(flow.edges, flow.nodes[i].id, indexOf).filter((j) => layers[j] < layer);
    const ordered = group.map((i, rank) => ({ i, rank, k: meanPos(earlier(i), pos) })).sort((a, b) => (a.k ?? a.rank) - (b.k ?? b.rank) || a.rank - b.rank);
    ordered.forEach(({ i }, row) => (pos[i] = row - (count - 1) / 2));
  });
  return { counts, pos };
}

function earlierNeighbors(edges, id, indexOf) {
  const others = edges.flatMap((e) => (e.from === id ? [e.to] : e.to === id ? [e.from] : []));
  return others.map((other) => indexOf.get(other));
}

function meanPos(near, pos) {
  if (near.length === 0) return null;
  return near.reduce((sum, j) => sum + pos[j], 0) / near.length;
}

export function columnsOf(flow) {
  return Math.max(...assignLayers(flow)) + 1;
}

export function widestColumn(flow) {
  const counts = new Map();
  for (const layer of assignLayers(flow)) counts.set(layer, (counts.get(layer) ?? 0) + 1);
  return Math.max(...counts.values());
}

function gridNodes(flow, { layers, rows, colWidth, rowHeight }) {
  const maxRows = Math.max(...rows.counts);
  return flow.nodes.map((node, i) => ({
    ...node,
    cx: MARGIN_X + layers[i] * colWidth,
    cy: (rows.pos[i] + (maxRows - 1) / 2) * rowHeight,
  }));
}

function clearCrossings(nodes, { edges, rowHeight }) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (let pass = 0; pass < CROSSING_PASSES; pass++) {
    for (const { from, to } of edges) {
      const a = byId.get(from);
      const b = byId.get(to);
      for (const node of nodes) {
        if (node === a || node === b) continue;
        const side = sideOfSegment(node, { a, b });
        if (Math.abs(side) < radiusOf(node) + CLEARANCE) node.cy += (side < 0 ? -1 : 1) * rowHeight * PUSH;
      }
    }
  }
}

function sideOfSegment(node, { a, b }) {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const t = ((node.cx - a.cx) * dx + (node.cy - a.cy) * dy) / (dx * dx + dy * dy);
  if (t < 0 || t > 1) return Infinity;
  return ((node.cx - a.cx) * dy - (node.cy - a.cy) * dx) / Math.hypot(dx, dy) * -1;
}

function radiusOf(node) {
  return Math.max(...HALF[node.kind]);
}

function placeEdges(edges, nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const shifts = parallelShifts(edges);
  return edges.map((edge, i) => lineFor({ ...edge, step: i + 1 }, byId, shifts[i]));
}

function parallelShifts(edges) {
  const groups = new Map();
  edges.forEach((edge, i) => {
    const key = [edge.from, edge.to].sort().join(">");
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const shifts = edges.map(() => 0);
  for (const members of groups.values()) {
    const ordered = [...members].sort((x, y) => Number(edges[x].from > edges[x].to) - Number(edges[y].from > edges[y].to) || x - y);
    ordered.forEach((edgeIndex, k) => (shifts[edgeIndex] = ((ordered.length - 1) / 2 - k) * PARALLEL_GAP));
  }
  return shifts;
}

function lineFor(edge, byId, shift) {
  const a = byId.get(edge.from);
  const b = byId.get(edge.to);
  const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
  const ux = (b.cx - a.cx) / dist;
  const uy = (b.cy - a.cy) / dist;
  const perp = upwardPerp(ux, uy);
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
    paired: shift !== 0,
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
