export const PRESETS = { mobile: [390, 844], tablet: [820, 1180], desktop: [1280, 800] };
export const DEFAULT_VIEWPORTS = ["mobile", "desktop"];
export const SCHEMES = { light: ["light"], dark: ["dark"], both: ["light", "dark"] };
export const BROWSERS = ["chromium", "firefox", "webkit"];

const SETTLE_MS = 500;
const TIMEOUT_MS = 30000;
const SLUG_MAX = 60;
const VALUE_FLAGS = {
  "--viewport": "viewport",
  "--scheme": "scheme",
  "--out": "out",
  "--mask": "mask",
  "--wait-for": "waitFor",
  "--steps": "steps",
  "--storage-state": "storageState",
  "--browser": "browser",
  "--channel": "channel",
  "--settle": "settleMs",
  "--timeout": "timeoutMs",
};
const REPEATED = ["viewport", "mask"];
const URL_PATTERN = /^(https?|file):\/\//;
const SIZE_PATTERN = /^(\d+)x(\d+)$/;

export function parseCaptureArgs(argv) {
  if (argv.includes("-h") || argv.includes("--help")) return { help: true };
  const raw = { urls: [], viewport: [], mask: [], fullPage: false };
  for (let i = 0; i < argv.length; i += 1) {
    const key = VALUE_FLAGS[argv[i]];
    if (argv[i] === "--full-page") raw.fullPage = true;
    else if (key && argv[i + 1] === undefined) return { usage: "missing value for " + argv[i] };
    else if (key) raw[key] = REPEATED.includes(key) ? [...raw[key], argv[++i]] : argv[++i];
    else if (argv[i].startsWith("-")) return { usage: "unknown flag " + argv[i] };
    else raw.urls.push(argv[i]);
  }
  return normalized(raw);
}

export function shotName({ url, viewport, scheme }) {
  const slug = url.replace(URL_PATTERN, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, SLUG_MAX) || "page";
  return slug + "-" + viewport.width + "x" + viewport.height + "-" + scheme + ".png";
}

function normalized(raw) {
  if (!raw.urls.length) return { usage: "need at least one URL" };
  const badUrl = raw.urls.find((url) => !URL_PATTERN.test(url));
  if (badUrl) return { usage: "URL must be http(s):// or file://: " + badUrl };
  if (!raw.out) return { usage: "--out DIR is required" };
  const viewports = (raw.viewport.length ? raw.viewport : DEFAULT_VIEWPORTS).map(parseViewport);
  const badViewport = viewports.find((viewport) => viewport.error);
  if (badViewport) return { usage: badViewport.error };
  const schemes = SCHEMES[raw.scheme || "light"];
  if (!schemes) return { usage: "--scheme must be light, dark, or both" };
  const browser = raw.browser || BROWSERS[0];
  if (!BROWSERS.includes(browser)) return { usage: "--browser must be " + BROWSERS.join(", ") };
  const timing = parseTiming(raw);
  if (timing.error) return { usage: timing.error };
  return { urls: raw.urls, out: raw.out, viewports, schemes, browser, channel: raw.channel || null, mask: raw.mask, waitFor: raw.waitFor || null, steps: raw.steps || null, storageState: raw.storageState || null, fullPage: raw.fullPage, ...timing };
}

function parseViewport(text) {
  if (PRESETS[text]) return { name: text, width: PRESETS[text][0], height: PRESETS[text][1] };
  const match = SIZE_PATTERN.exec(text);
  if (!match) return { error: "--viewport must be WxH or one of " + Object.keys(PRESETS).join(", ") + ": " + text };
  return { name: text, width: Number(match[1]), height: Number(match[2]) };
}

function parseTiming(raw) {
  const settleMs = raw.settleMs === undefined ? SETTLE_MS : Number(raw.settleMs);
  const timeoutMs = raw.timeoutMs === undefined ? TIMEOUT_MS : Number(raw.timeoutMs);
  if (!Number.isInteger(settleMs) || settleMs < 0) return { error: "--settle must be whole milliseconds" };
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) return { error: "--timeout must be positive milliseconds" };
  return { settleMs, timeoutMs };
}
