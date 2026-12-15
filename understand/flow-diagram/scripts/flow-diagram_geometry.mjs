export function boxesOverlap(a, b) {
  return Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth && Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight;
}

export function growBox(box, pad) {
  return { ...box, halfWidth: box.halfWidth + pad, halfHeight: box.halfHeight + pad };
}

export function boxInside(box, bounds) {
  return box.x - box.halfWidth >= bounds.left && box.x + box.halfWidth <= bounds.right && box.y - box.halfHeight >= bounds.top && box.y + box.halfHeight <= bounds.bottom;
}

export function segmentHitsBox(seg, box) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const limits = [
    [-dx, seg.x1 - (box.x - box.halfWidth)],
    [dx, box.x + box.halfWidth - seg.x1],
    [-dy, seg.y1 - (box.y - box.halfHeight)],
    [dy, box.y + box.halfHeight - seg.y1],
  ];
  let enter = 0;
  let leave = 1;
  for (const [direction, room] of limits) {
    if (direction === 0 && room < 0) return false;
    if (direction === 0) continue;
    if (direction < 0) enter = Math.max(enter, room / direction);
    else leave = Math.min(leave, room / direction);
    if (enter > leave) return false;
  }
  return true;
}
