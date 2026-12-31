const FENCE = /^\s*```/;
const INLINE_CODE = /`[^`]*`/g;
const LINK = /\]\(([^)\s]+)\)/g;

export function markdownLinkTargets(source) {
  const targets = [];
  let fenced = false;
  for (const line of source.split("\n")) {
    if (FENCE.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    pushLinks(line.replace(INLINE_CODE, ""), targets);
  }
  return targets;
}

function pushLinks(line, targets) {
  for (const match of line.matchAll(new RegExp(LINK.source, "g"))) {
    const target = match[1].split("#")[0];
    if (target && isRelativeLink(target)) targets.push(target);
  }
}

function isRelativeLink(target) {
  if (target.startsWith("http://") || target.startsWith("https://")) return false;
  if (target.startsWith("mailto:") || target.startsWith("/")) return false;
  if (/[<{$*]|YYYY/.test(target)) return false;
  if (target.startsWith("./") || target.startsWith("../")) return true;
  return /^[^:].+\.[A-Za-z0-9]+$/.test(target);
}
