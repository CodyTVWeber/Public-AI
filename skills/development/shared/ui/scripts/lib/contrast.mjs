const CHANNEL_MAX = 255;
const LINEAR_KNEE = 0.03928;
const LINEAR_DIVISOR = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_SCALE = 1.055;
const GAMMA = 2.4;
const WEIGHTS = [0.2126, 0.7152, 0.0722];
const FLARE = 0.05;
const LARGE_PX = 24;
const LARGE_BOLD_PX = 18.66;
const BOLD = 700;
const WHITE = { r: CHANNEL_MAX, g: CHANNEL_MAX, b: CHANNEL_MAX, a: 1 };
const RGB_PATTERN = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/;
const PERCENT = 100;

export const MIN_RATIO = { text: 4.5, large: 3 };

export function parseColor(text) {
  const match = RGB_PATTERN.exec(String(text).trim());
  if (!match) return null;
  const alpha = match[4] === undefined ? 1 : parseAlpha(match[4]);
  return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: alpha };
}

export function contrastRatio(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (light + FLARE) / (dark + FLARE);
}

export function flattenBackground(layers) {
  const colors = layers.map(parseColor);
  if (colors.some((color) => !color)) return null;
  return colors.reverse().reduce((under, over) => blend(over, under), WHITE);
}

export function requiredRatio(fontSizePx, fontWeight) {
  const large = fontSizePx >= LARGE_PX || (fontSizePx >= LARGE_BOLD_PX && Number(fontWeight) >= BOLD);
  return large ? MIN_RATIO.large : MIN_RATIO.text;
}

export function blend(over, under) {
  const mix = (top, bottom) => top * over.a + bottom * (1 - over.a);
  return { r: mix(over.r, under.r), g: mix(over.g, under.g), b: mix(over.b, under.b), a: 1 };
}

function parseAlpha(text) {
  return text.endsWith("%") ? Number(text.slice(0, -1)) / PERCENT : Number(text);
}

function luminance(color) {
  const linear = [color.r, color.g, color.b].map((channel) => {
    const value = channel / CHANNEL_MAX;
    return value <= LINEAR_KNEE ? value / LINEAR_DIVISOR : ((value + GAMMA_OFFSET) / GAMMA_SCALE) ** GAMMA;
  });
  return linear.reduce((sum, value, i) => sum + value * WEIGHTS[i], 0);
}
