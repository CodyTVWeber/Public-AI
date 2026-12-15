import { boxesOverlap, segmentHitsBox } from "../flow-diagram_geometry.mjs";
import { labelledLayout } from "../flow-diagram_labels.mjs";
import { nodeBounds } from "../flow-diagram_bounds.mjs";

export function labelViolations(flow) {
  const laid = labelledLayout(flow);
  const found = laid.clashes > 0 ? [`${flow.id}: ${laid.clashes} unresolved label clashes`] : [];
  for (const edge of laid.edges) {
    const block = laid.blocks.get(edge);
    const name = `${flow.id} step ${edge.step}`;
    if (distanceToEdge(block, edge) > MAX_EDGE_DISTANCE) found.push(`${name}: label farther than ${MAX_EDGE_DISTANCE}px from its edge`);
    for (const other of laid.edges.filter((o) => o !== edge)) {
      if (segmentHitsBox(other, block)) found.push(`${name}: label box crosses edge of step ${other.step}`);
    }
    for (const other of laid.edges.filter((o) => o.step > edge.step)) {
      if (boxesOverlap(block, laid.blocks.get(other))) found.push(`${name}: label box overlaps label of step ${other.step}`);
    }
    for (const node of laid.nodes) {
      if (boxesOverlap(block, nodeBounds(node))) found.push(`${name}: label box overlaps node ${node.label}`);
    }
  }
  return found;
}

export function distanceToEdge(box, edge) {
  let nearest = Infinity;
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const x = edge.x1 + (edge.x2 - edge.x1) * t;
    const y = edge.y1 + (edge.y2 - edge.y1) * t;
    const gapX = Math.max(Math.abs(x - box.x) - box.halfWidth, 0);
    const gapY = Math.max(Math.abs(y - box.y) - box.halfHeight, 0);
    nearest = Math.min(nearest, Math.hypot(gapX, gapY));
  }
  return nearest;
}

const MAX_EDGE_DISTANCE = 40;
const SAMPLES = 200;
