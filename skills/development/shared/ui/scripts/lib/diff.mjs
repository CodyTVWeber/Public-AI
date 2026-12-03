const RGBA = 4;
const OPAQUE = 255;
const FADE = 3;
const MARK = [OPAQUE, 0, 0, OPAQUE];
const VERDICT = { pass: "pass", fail: "fail" };

export const DEFAULTS = { threshold: 0.01, tolerance: 16 };

export function diffImages(pair, tolerance = DEFAULTS.tolerance) {
  const { before, after } = pair;
  const size = { width: before.width, height: before.height };
  if (before.width !== after.width || before.height !== after.height) {
    return { ...size, sizeMismatch: { before: [before.width, before.height], after: [after.width, after.height] } };
  }
  const total = size.width * size.height;
  const data = new Uint8Array(total * RGBA);
  let changed = 0;
  for (let p = 0; p < total; p += 1) {
    const at = p * RGBA;
    const moved = pixelDelta(pair, at) > tolerance;
    if (moved) changed += 1;
    data.set(moved ? MARK : faded(after.data, at), at);
  }
  return { ...size, changed, total, ratio: total ? changed / total : 0, image: { ...size, data } };
}

export function verdict(result, threshold = DEFAULTS.threshold) {
  if (result.sizeMismatch) return { verdict: VERDICT.fail, reason: "size" };
  return result.ratio > threshold ? { verdict: VERDICT.fail, reason: "ratio" } : { verdict: VERDICT.pass, reason: "within" };
}

function pixelDelta(pair, at) {
  let max = 0;
  for (let c = 0; c < RGBA; c += 1) max = Math.max(max, Math.abs(pair.before.data[at + c] - pair.after.data[at + c]));
  return max;
}

function faded(data, at) {
  const gray = Math.round((data[at] + data[at + 1] + data[at + 2]) / FADE);
  const light = OPAQUE - Math.round((OPAQUE - gray) / FADE);
  return [light, light, light, OPAQUE];
}
