import { blend, contrastRatio, flattenBackground, parseColor, requiredRatio } from "./contrast.mjs";

export const SEVERITY = { bug: "bug", suggestion: "suggestion" };
export const LAYOUT_SHIFT = { suggestion: 0.1, bug: 0.25 };

const HTTP_ERROR = 400;
const DOCUMENT = "document";
const ASSET_TYPES = [DOCUMENT, "script", "stylesheet", "image", "font", "media"];
const RESOURCE_ERROR = "Failed to load resource";
const AXE_BUGS = ["critical", "serious"];
const RATIO_DIGITS = 2;
const TEXT_SAMPLE = 60;

export function findingsFrom(facts) {
  return [
    ...navigationFindings(facts.navigation),
    ...(facts.steps || []).map((item) => finding(SEVERITY.bug, "step")(item.step, item.error)),
    ...consoleFindings(facts.console || []),
    ...requestFindings(facts.requests || []),
    ...(facts.images || []).map((image) => finding(SEVERITY.bug, "broken-image")(image.selector, "image failed to load: " + image.src)),
    ...overflowFindings(facts.overflow),
    ...(facts.clipped || []).map((item) => finding(SEVERITY.suggestion, "clipped-text")(item.selector, "text cut off: " + sample(item.text))),
    ...layoutShiftFindings(facts.layoutShift),
    ...contrastFindings(facts.text || []).findings,
    ...axeFindings(facts.axe || []),
  ];
}

export function contrastFindings(texts) {
  const findings = [];
  let unknown = 0;
  for (const text of texts) {
    const ratio = textRatio(text);
    if (ratio === null) unknown += 1;
    const needed = requiredRatio(text.fontSize, text.fontWeight);
    if (ratio !== null && ratio < needed) {
      findings.push(finding(SEVERITY.bug, "contrast")(text.selector, ratio.toFixed(RATIO_DIGITS) + ":1 < " + needed + ":1 on " + sample(text.text)));
    }
  }
  return { findings, unknown };
}

export function tally(findings) {
  return findings.reduce((counts, item) => ({ ...counts, [item.severity]: counts[item.severity] + 1 }), { bug: 0, suggestion: 0 });
}

function textRatio(text) {
  if (text.complexBackground) return null;
  const background = flattenBackground(text.background || []);
  const color = parseColor(text.color);
  if (!background || !color) return null;
  return contrastRatio(blend(color, background), background);
}

function navigationFindings(navigation) {
  if (!navigation) return [];
  if (navigation.error) return [finding(SEVERITY.bug, "navigation")(navigation.url, navigation.error)];
  if (navigation.status >= HTTP_ERROR) return [finding(SEVERITY.bug, "navigation")(navigation.url, "HTTP " + navigation.status)];
  return [];
}

function consoleFindings(messages) {
  return messages.filter((message) => !String(message.text).startsWith(RESOURCE_ERROR)).map((message) => finding(SEVERITY.bug, "console-error")(message.source || "page", sample(message.text)));
}

function requestFindings(requests) {
  return requests
    .filter((request) => request.failure || request.status >= HTTP_ERROR)
    .map((request) => {
      const severity = ASSET_TYPES.includes(request.resourceType) ? SEVERITY.bug : SEVERITY.suggestion;
      const why = request.failure || "HTTP " + request.status;
      return finding(severity, "failed-request")(request.url, request.resourceType + " " + why);
    });
}

function overflowFindings(overflow) {
  if (!overflow || overflow.scrollWidth <= overflow.viewportWidth) return [];
  return [finding(SEVERITY.bug, "horizontal-overflow")(DOCUMENT, "page is " + overflow.scrollWidth + "px wide in a " + overflow.viewportWidth + "px viewport")];
}

function layoutShiftFindings(score) {
  if (typeof score !== "number" || score <= LAYOUT_SHIFT.suggestion) return [];
  const severity = score > LAYOUT_SHIFT.bug ? SEVERITY.bug : SEVERITY.suggestion;
  return [finding(severity, "layout-shift")(DOCUMENT, "cumulative layout shift " + score.toFixed(RATIO_DIGITS))];
}

function axeFindings(violations) {
  return violations.map((violation) => {
    const severity = AXE_BUGS.includes(violation.impact) ? SEVERITY.bug : SEVERITY.suggestion;
    return finding(severity, "axe:" + violation.id)((violation.targets || []).join(", "), violation.help);
  });
}

function finding(severity, check) {
  return (where, detail) => ({ severity, check, where, detail });
}

function sample(text) {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  return flat.length > TEXT_SAMPLE ? flat.slice(0, TEXT_SAMPLE) + "…" : flat;
}
