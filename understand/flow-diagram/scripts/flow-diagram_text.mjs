export function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function wrap(label, width) {
  const lines = [];
  let line = "";
  for (const piece of piecesOf(label, width)) {
    if (line && (line + " " + piece).length > width) {
      lines.push(line);
      line = piece;
    } else {
      line = line ? `${line} ${piece}` : piece;
    }
  }
  return [...lines, line];
}

export function round(n) {
  return Math.round(n * ROUND_SCALE) / ROUND_SCALE;
}

function piecesOf(label, width) {
  return label.split(/\s+/).flatMap((word) => word.match(new RegExp(`.{1,${width}}`, "g")) ?? [""]);
}

const ROUND_SCALE = 10;
