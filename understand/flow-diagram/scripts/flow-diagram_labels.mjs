import { boxesOverlap, boxInside, growBox, segmentHitsBox } from "./flow-diagram_geometry.mjs";
import { nodeBounds } from "./flow-diagram_bounds.mjs";
import { layoutFlow } from "./flow-diagram_layout.mjs";
import { TAG_HEIGHT } from "./flow-diagram_shapes.mjs";
import { wrap } from "./flow-diagram_text.mjs";

export function labelledLayout(flow) {
  let best = null;
  for (let step = 0; step <= GROWTH_STEPS; step++) {
    const laid = layoutFlow(flow, { col: 1 + step * COL_GROWTH, row: 1 + step * ROW_GROWTH });
    const placed = placeLabels(laid);
    if (best === null || placed.clashes < best.clashes) best = { ...laid, ...placed };
    if (placed.clashes === 0) break;
  }
  return best;
}

export function placeLabels(laid) {
  const scene = { edges: laid.edges, obstacles: laid.nodes.map(nodeBounds), bounds: boundsOf(laid), taken: [] };
  const blocks = new Map();
  let clashes = 0;
  for (const edge of [...laid.edges].sort((a, b) => Number(b.paired) - Number(a.paired))) {
    const chosen = chooseBlock(edge, scene);
    scene.taken.push(chosen.block);
    blocks.set(edge, chosen.block);
    clashes += chosen.count;
  }
  return { blocks, clashes };
}

function boundsOf(laid) {
  return { left: BOUNDS_MARGIN, top: TITLE_BOTTOM, right: laid.width - BOUNDS_MARGIN, bottom: laid.height - BOUNDS_MARGIN };
}

function chooseBlock(edge, scene) {
  const lines = wrap(edge.label, EDGE_WRAP);
  let best = null;
  for (const spot of spotsFor(edge)) {
    const block = blockAt({ edge, lines, ...spot });
    const count = clashes({ block, edge, scene });
    if (count === 0) return { block, count };
    if (best === null || count < best.count) best = { block, count };
  }
  return best;
}

function spotsFor(edge) {
  const sides = edge.paired ? [Math.sign(edge.shift), -Math.sign(edge.shift)] : [1, -1];
  const spots = [];
  for (const reach of REACHES) {
    for (const t of POSITIONS) spots.push(...sides.map((side) => ({ side, t, reach })));
  }
  return spots;
}

function blockAt({ edge, lines, side, t, reach }) {
  const halfWidth = Math.max(textHalfWidth(lines), edge.gap ? TAG_HALF_WIDTH : 0);
  const textHeight = lines.length * EDGE_LINE;
  const tagBand = edge.gap ? TAG_HEIGHT + TAG_GAP : 0;
  const halfHeight = (textHeight + tagBand) / 2;
  const lift = LABEL_OFFSET + reach + halfWidth * Math.abs(edge.perp.x) + halfHeight * Math.abs(edge.perp.y);
  const x = edge.x1 + (edge.x2 - edge.x1) * t + edge.perp.x * lift * side;
  const y = edge.y1 + (edge.y2 - edge.y1) * t + edge.perp.y * lift * side;
  const tagNearEdge = side * edge.perp.y < 0;
  const tagY = tagNearEdge ? y + halfHeight - TAG_HEIGHT : y - halfHeight;
  const textY = y + (edge.gap ? (tagNearEdge ? -1 : 1) * (tagBand / 2) : 0);
  return { x, y, halfWidth, halfHeight, lines, textY, tagY: edge.gap ? tagY : null };
}

function textHalfWidth(lines) {
  return ((Math.max(...lines.map((line) => line.length)) + 2) * CHAR_WIDTH) / 2;
}

function clashes({ block, edge, scene }) {
  const box = growBox(block, CLEAR);
  const crossed = scene.edges.filter((other) => other !== edge && segmentHitsBox(other, box));
  const nodes = scene.obstacles.filter((node) => boxesOverlap(box, growBox(node, CLEAR)));
  const labels = scene.taken.filter((label) => boxesOverlap(box, label));
  return crossed.length + nodes.length + labels.length + (boxInside(block, scene.bounds) ? 0 : 1);
}

const EDGE_WRAP = 22;
export const EDGE_LINE = 14;
const TAG_GAP = 2;
const CHAR_WIDTH = 5.8;
const LABEL_OFFSET = 12;
const CLEAR = 3;
const GROWTH_STEPS = 6;
const COL_GROWTH = 0.08;
const ROW_GROWTH = 0.14;
const TAG_HALF_WIDTH = 18;
const POSITIONS = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8];
const REACHES = [0, 16, 32];
const BOUNDS_MARGIN = 4;
const TITLE_BOTTOM = 42;
