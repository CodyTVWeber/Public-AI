import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const RAIN_POP = 20;
const WMO = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "weather-wmo.json"), "utf8"));

export function weekOf(data) {
  const daily = data?.daily;
  const times = list(daily?.time);
  return times.map((iso, i) => slotOf({ iso, daily, i }));
}

export function rainOf(data) {
  const hourly = data?.hourly;
  const times = list(hourly?.time);
  const pops = list(hourly?.precipitation_probability);
  const codes = list(hourly?.weather_code);
  const rows = times.map((iso, i) => ({ iso, pop: pops[i], label: wmoLabel(codes[i]) }))
    .filter((row) => Number(row.pop) >= RAIN_POP);
  return windowsOf(rows);
}

function slotOf(row) {
  const label = wmoLabel(list(row.daily.weather_code)[row.i]);
  return {
    date: dateOf(row.iso),
    name: row.i === 0 ? "Today" : weekdayName(row.iso),
    high: num(list(row.daily.temperature_2m_max)[row.i]),
    low: num(list(row.daily.temperature_2m_min)[row.i]),
    day_short: label,
    night_short: label,
    day_detailed: label,
    wind: windSpeed(list(row.daily.wind_speed_10m_max)[row.i]),
    wind_dir: windDir(list(row.daily.wind_direction_10m_dominant)[row.i]),
    day_pop: num(list(row.daily.precipitation_probability_max)[row.i]),
  };
}

function windowsOf(rows) {
  const out = [];
  let cur = null;
  for (const row of rows) {
    if (cur && sameHourChain(cur.end, row.iso) && dateOf(cur.start) === dateOf(row.iso)) {
      cur.end = row.iso;
      cur.pop = Math.max(cur.pop, Number(row.pop));
      if (row.label && !cur.labels.includes(row.label)) cur.labels.push(row.label);
      continue;
    }
    if (cur) out.push(windowRow(cur));
    cur = { start: row.iso, end: row.iso, pop: Number(row.pop), labels: row.label ? [row.label] : [] };
  }
  if (cur) out.push(windowRow(cur));
  return out;
}

function windowRow(cur) {
  const start = clock(cur.start);
  const end = clock(cur.end);
  return {
    date: dateOf(cur.start),
    pop: cur.pop,
    label: cur.labels.join(" / "),
    window: start === end ? start : `${start}${RANGE}${end}`,
  };
}

function sameHourChain(prevIso, nextIso) {
  return Date.parse(nextIso) - Date.parse(prevIso) <= HOUR_MS;
}

function clock(iso) {
  const m = /T(\d{2})/.exec(iso);
  let h = m ? Number(m[1]) : 0;
  const ap = h >= NOON ? "PM" : "AM";
  h = h % NOON;
  if (h === 0) h = NOON;
  return `${h} ${ap}`;
}

function weekdayName(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" });
}

function windSpeed(value) {
  const n = num(value);
  return n === null ? "" : `${n} mph`;
}

function windDir(deg) {
  const n = num(deg);
  if (n === null) return "";
  return COMPASS[Math.round(n / DEG_SLICE) % COMPASS.length];
}

function wmoLabel(code) {
  return WMO[Number(code)] || "—";
}

function dateOf(iso) {
  return String(iso).slice(0, ISO_DAY);
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

const RANGE = "–";
const HOUR_MS = 3600000;
const NOON = 12;
const ISO_DAY = 10;
const DEG_SLICE = 45;
