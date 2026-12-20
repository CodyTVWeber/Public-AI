import {
  FAIL_GRADE, FAIL_RATE, MIN_GRADE_N, PAIR_MIN_P, PAIR_MIN_SESSIONS, ZERO_HIT_DAYS,
} from "./ai-health_const.mjs";
import { fileAgeDays } from "./ai-health_age.mjs";
import { allowedSlugs } from "./ai-health_allow.mjs";
import { readEvents } from "./ai-health_store.mjs";
import { absOf, gitFiles, readText } from "./ai-health_fs.mjs";
import { SKILL_FILE } from "./ai-health_const.mjs";

export function weekId(now = new Date()) {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date - yearStart) / MS_PER_DAY) + 1) / 7);
  return `${date.getUTCFullYear()}-${String(week).padStart(2, "0")}`;
}

export function buildBatch(job) {
  const events = (job.events || readEvents(job.home)).filter((row) => allowedSlugs(job.root).has(row.slug));
  const usage = usageOf(events);
  return {
    week: job.week || weekId(job.now),
    usage,
    effectiveness: effectivenessOf(usage),
    zeroHit: zeroHitOf(job.root, usage),
    pairs: pairOf(events),
    learn: job.learn || { correction: 0, rework: 0 },
  };
}

export function renderBatch(batch) {
  return [
    `# ai-health ${batch.week}`,
    "",
    "## Usage",
    ...usageLines(batch.usage),
    "",
    "## Effectiveness",
    ...effectLines(batch.effectiveness),
    "",
    "## Zero-hit files",
    ...zeroLines(batch.zeroHit),
    "",
    "## Combine candidates",
    ...pairLines(batch.pairs),
    "",
    "## Learn signals",
    `correction ${batch.learn.correction}`,
    `rework ${batch.learn.rework}`,
    "",
  ].join("\n");
}

function usageOf(events) {
  const map = new Map();
  for (const row of events) bumpUsage(map, row);
  return [...map.values()].sort((a, b) => a.slug.localeCompare(b.slug));
}

function bumpUsage(map, row) {
  const cur = map.get(row.slug) || emptyUsage(row.slug);
  cur.n += 1;
  cur.est += row.weight || 1;
  cur.grades += row.grade;
  if (row.grade === 0) cur.fails += 1;
  cur.tags[row.tag] = (cur.tags[row.tag] || 0) + 1;
  map.set(row.slug, cur);
}

function emptyUsage(slug) {
  return { slug, n: 0, est: 0, grades: 0, fails: 0, tags: {} };
}

function effectivenessOf(usage) {
  return usage.map((row) => ({
    slug: row.slug,
    n: row.n,
    avg: row.n ? row.grades / row.n : 0,
    failRate: row.n ? row.fails / row.n : 0,
    flag: flagged(row),
  }));
}

function flagged(row) {
  if (row.n >= MIN_GRADE_N && row.grades / row.n < FAIL_GRADE) return true;
  return row.n > 0 && row.fails / row.n >= FAIL_RATE;
}

function zeroHitOf(root, usage) {
  const hit = new Set(usage.map((row) => row.slug));
  return catalogFiles(root).filter((slug) => unusedOld(root, slug, hit));
}

function unusedOld(root, slug, hit) {
  if (hit.has(slug) || hit.has(skillNameOf(slug))) return false;
  return fileAgeDays(root, slug) >= ZERO_HIT_DAYS;
}

function catalogFiles(root) {
  const names = new Set(catalogNames(root));
  return gitFiles(root).filter((rel) => names.has(skillNameOf(rel)));
}

function catalogNames(root) {
  const text = readText(absOf(root, "CATALOG.md")) || "";
  return [...text.matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]);
}

function skillNameOf(rel) {
  if (!rel.endsWith(`/${SKILL_FILE}`) && rel !== SKILL_FILE) return "";
  const parts = rel.split("/");
  return parts[parts.length - 2] || "";
}

function pairOf(events) {
  const sessions = sessionsOf(events);
  const slugs = [...new Set(events.map((row) => row.slug))].sort();
  const pairs = [];
  for (let i = 0; i < slugs.length; i += 1) addPairs({ pairs, slugs, sessions, i });
  return pairs;
}

function addPairs(job) {
  for (let j = job.i + 1; j < job.slugs.length; j += 1) {
    const pair = scorePair(job.sessions, job.slugs[job.i], job.slugs[j]);
    if (pair) job.pairs.push(pair);
  }
}

function scorePair(sessions, a, b) {
  const both = sessions.filter((set) => set.has(a) && set.has(b)).length;
  if (both < PAIR_MIN_SESSIONS) return null;
  const pa = both / sessions.filter((set) => set.has(a)).length;
  const pb = both / sessions.filter((set) => set.has(b)).length;
  if (pa < PAIR_MIN_P || pb < PAIR_MIN_P) return null;
  return { a, b, pba: pa, pab: pb, sessions: both };
}

function sessionsOf(events) {
  const map = new Map();
  for (const row of events) {
    const set = map.get(row.session) || new Set();
    set.add(row.slug);
    map.set(row.session, set);
  }
  return [...map.values()];
}

function usageLines(usage) {
  if (!usage.length) return ["none"];
  return usage.map((row) => `${row.slug} n=${row.n} est=${row.est}`);
}

function effectLines(rows) {
  if (!rows.length) return ["none"];
  return rows.map((row) => `${row.slug} avg=${row.avg.toFixed(2)} fail=${row.failRate.toFixed(2)} flag=${row.flag}`);
}

function zeroLines(rows) {
  if (!rows.length) return ["none"];
  return rows.map((slug) => slug);
}

function pairLines(rows) {
  if (!rows.length) return ["none"];
  return rows.map((row) => `${row.a} ${row.b} sessions=${row.sessions}`);
}

const MS_PER_DAY = 86400000;
