export function parseState(raw) {
  try {
    const parsed = JSON.parse(raw || "{}");
    return { done: parsed.done || {}, hide: !!parsed.hide };
  } catch { return emptyState(); }
}

export function emptyState() {
  return { done: {}, hide: false };
}

export function allSteps(card) {
  return card.groups.flatMap((g) => g.steps);
}

export function unflagSteps(cards, ids) {
  return stepsForIds(cards, ids).filter((s) => s.unflag);
}

export function cardsById(cards) {
  return Object.fromEntries(cards.map((c) => [c.id, c]));
}

export function buildLanes(lanes, cards) {
  const placed = new Set((lanes || []).flatMap((l) => l.cardIds));
  const rest = cards.filter((c) => !placed.has(c.id)).map((c) => c.id);
  const out = (lanes || []).slice();
  if (rest.length) out.push({ id: "other", title: "Other", cardIds: rest });
  return out;
}

export function progressPct(done, total) {
  return total ? Math.round((done / total) * PCT) : 0;
}

export function overallText(done, total) {
  return progressText(done, total) + " done";
}

export function progressText(done, total) {
  return done + " of " + total + " steps";
}

export function linkUrl(link, card) {
  return LINK_REF[link.ref] ? card[LINK_REF[link.ref]] : link.url;
}

export function externalTarget(url) {
  return MAILTO.test(url) ? {} : { target: "_blank", rel: "noopener noreferrer" };
}

export function bulkLinkLabel(card) {
  return card.sender + ": " + shortTitle(card.title, TITLE_MAX);
}

export function shortTitle(title, max) {
  return title.length > max ? title.slice(0, max) + "..." : title;
}

export function coverageSummary(title, asOf) {
  return title + " (as of " + fmtDate(asOf) + ")";
}

export function pageDateLine(date, subtitle) {
  return formatUtcDate(date, DATE_LONG) + " · " + subtitle;
}

export function fmtDate(iso) {
  return formatUtcDate(iso, DATE_SHORT);
}

export function setDoneFlag(done, change) {
  const next = { ...done };
  if (change.on) next[change.id] = true;
  else delete next[change.id];
  return next;
}

export function allMarked(done, steps) {
  return steps.length > 0 && steps.every((s) => !!done[s.id]);
}

export function countDone(done, steps) {
  return steps.reduce((n, s) => n + (done[s.id] ? 1 : 0), 0);
}

function stepsForIds(cards, ids) {
  const wanted = new Set(ids);
  return cards.filter((c) => wanted.has(c.id)).flatMap(allSteps);
}

function formatUtcDate(iso, opts) {
  const p = iso.split("-");
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString("en-US", opts);
}

const MAILTO = /^mailto:/;
const LINK_REF = { webLink: "webLink" };
const PCT = 100;
const TITLE_MAX = 32;
const NUMERIC = "numeric";
const DATE_SHORT = { month: "short", day: NUMERIC, year: NUMERIC, timeZone: "UTC" };
const DATE_LONG = { weekday: "long", month: "long", day: NUMERIC, year: NUMERIC, timeZone: "UTC" };
