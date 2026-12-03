export const PROBE_LIMITS = { text: 400, clipped: 40, slack: 1, observeMs: 100 };

export function pageScript(probe) {
  return "(" + probe + ")(" + describe + ", " + JSON.stringify(PROBE_LIMITS) + ")";
}

export function probeText(name, limits) {
  const owns = (el) => [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
  const shown = (el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
  const layers = (el) => {
    const found = [];
    for (let at = el; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.backgroundImage !== "none") return { found, complex: true };
      if (style.backgroundColor !== "transparent" && style.backgroundColor !== "rgba(0, 0, 0, 0)") found.push(style.backgroundColor);
      if (style.backgroundColor.startsWith("rgb(")) break;
    }
    return { found, complex: false };
  };
  return [...document.body.querySelectorAll("*")].filter((el) => owns(el) && shown(el)).slice(0, limits.text).map((el) => {
    const style = getComputedStyle(el);
    const background = layers(el);
    return { selector: name(el), text: el.textContent, color: style.color, background: background.found,
      complexBackground: background.complex, fontSize: parseFloat(style.fontSize), fontWeight: style.fontWeight };
  });
}

export function probeImages(name) {
  return [...document.images].filter((img) => img.complete && img.naturalWidth === 0 && (img.currentSrc || img.src))
    .map((img) => ({ selector: name(img), src: img.currentSrc || img.src }));
}

export function probeClipped(name, limits) {
  const clips = ["hidden", "clip"];
  const hides = (style) => clips.includes(style.overflowX) || clips.includes(style.overflowY) || style.textOverflow === "ellipsis";
  const spills = (el) => el.scrollWidth > el.clientWidth + limits.slack || el.scrollHeight > el.clientHeight + limits.slack;
  return [...document.body.querySelectorAll("*")]
    .filter((el) => el.textContent.trim() && !el.title && hides(getComputedStyle(el)) && spills(el))
    .slice(0, limits.clipped).map((el) => ({ selector: name(el), text: el.textContent }));
}

export function probeOverflow() {
  return { scrollWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth };
}

export function probeLayoutShift(_name, limits) {
  if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return null;
  return new Promise((resolve) => {
    let total = 0;
    new PerformanceObserver((list) => {
      total += list.getEntries().filter((entry) => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0);
    }).observe({ type: "layout-shift", buffered: true });
    setTimeout(() => resolve(total), limits.observeMs);
  });
}

function describe(el) {
  const id = el.id ? "#" + el.id : "";
  const kind = !id && el.classList.length ? "." + el.classList[0] : "";
  return el.tagName.toLowerCase() + id + kind;
}
