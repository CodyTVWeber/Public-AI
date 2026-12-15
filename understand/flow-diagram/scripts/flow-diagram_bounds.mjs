import { wrap } from "./flow-diagram_text.mjs";

export function nodeBounds(node) {
  const [halfWidth, halfHeight] = HALF[node.kind];
  const box = { x: node.cx, y: node.cy, halfWidth, halfHeight };
  return node.kind === "actor" ? withActorLabel(box, node.label) : box;
}

function withActorLabel(box, label) {
  const lines = wrap(label, ACTOR_WRAP);
  const halfWidth = Math.max(box.halfWidth, (Math.max(...lines.map((l) => l.length)) * ACTOR_CHAR_WIDTH) / 2);
  const top = box.y - box.halfHeight;
  const bottom = box.y + ACTOR_LABEL_DROP + ACTOR_LABEL_HALF_HEIGHT + (lines.length - 1) * ACTOR_LINE_HEIGHT;
  return { x: box.x, y: (top + bottom) / 2, halfWidth, halfHeight: (bottom - top) / 2 };
}

export const ACTOR_LABEL_DROP = 50;
export const ACTOR_WRAP = 16;
export const HALF = { actor: [22, 34], service: [44, 44], db: [44, 36], saas: [64, 28] };
const ACTOR_CHAR_WIDTH = 7;
const ACTOR_LINE_HEIGHT = 15;
const ACTOR_LABEL_HALF_HEIGHT = 8;
