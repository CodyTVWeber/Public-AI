import { humanMinutes } from "./work-telemetry_bursts.mjs";
import { isMapped, parseIsoMs, SEC_PER_MIN } from "./work-telemetry_lib.mjs";

export function boundMs(value, label) {
  if (!value) return undefined;
  return parseIsoMs(value, label);
}

export function infer(events, config) {
  const filtered = events.filter((event) => passesFilters(event, config));
  return {
    human_min: roundMin(humanMinutes(humans(filtered), config)),
    ai_min: roundMin(aiMinutes(filtered)),
    ai_infra_usd: roundCents(infraCost(filtered)),
    by_project: groupBy(filtered, "project", config),
    by_work_id: groupBy(filtered, "work_id", config),
    event_count: filtered.length,
    unmapped_count: filtered.filter((event) => !isMapped(event)).length,
    config: publicConfig(config),
  };
}

function groupBy(events, key, config) {
  const groups = {};
  for (const event of events) {
    const name = event[key];
    if (!name) continue;
    if (!groups[name]) groups[name] = [];
    groups[name].push(event);
  }
  const out = {};
  for (const [name, group] of Object.entries(groups).sort(byKey)) {
    out[name] = rollup(group, config);
  }
  return out;
}

function rollup(events, config) {
  return {
    human_min: roundMin(humanMinutes(humans(events), config)),
    ai_min: roundMin(aiMinutes(events)),
    ai_infra_usd: roundCents(infraCost(events)),
    event_count: events.length,
    unmapped_count: events.filter((event) => !isMapped(event)).length,
  };
}

function humans(events) {
  return events.filter((event) => event.actor === "human");
}

function aiMinutes(events) {
  return events
    .filter((event) => event.actor === "ai")
    .reduce((sum, event) => sum + (event.duration_s || 0) / SEC_PER_MIN, 0);
}

function infraCost(events) {
  return events
    .filter((event) => event.actor === "ai" || event.actor === "infra")
    .reduce((sum, event) => sum + (event.cost_usd || 0), 0);
}

function passesFilters(event, config) {
  if (config.project && event.project !== config.project) return false;
  if (config.workId && event.work_id !== config.workId) return false;
  const ms = Date.parse(event.ts);
  if (config.fromMs !== undefined && ms < config.fromMs) return false;
  if (config.toMs !== undefined && ms > config.toMs) return false;
  return Number.isFinite(ms);
}

function publicConfig(config) {
  return {
    bridge_gap_min: config.bridgeGapMin,
    pad_before_min: config.padBeforeMin,
    pad_after_min: config.padAfterMin,
    min_burst_min: config.minBurstMin,
    from: config.from || null,
    to: config.to || null,
    project: config.project || null,
    work_id: config.workId || null,
  };
}

function roundMin(value) {
  return Math.round(value * CENTS) / CENTS;
}

function roundCents(value) {
  return Math.round(value * CENTS) / CENTS;
}

function byKey(left, right) {
  return left[0] < right[0] ? -1 : 1;
}

const CENTS = 100;
