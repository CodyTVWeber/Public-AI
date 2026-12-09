import { readFileSync } from "node:fs";
import { join } from "node:path";

export async function loadWeather(ctx) {
  if (ctx.source === "fixture") return readFixture(ctx.pack);
  if (!validCoords(ctx.config?.coords)) return missingCoords();
  return liveWeather(ctx.config.coords, ctx.fetch);
}

function readFixture(pack) {
  return JSON.parse(readFileSync(join(pack, "fixtures/weather.json"), "utf8"));
}

async function liveWeather(coords, fetchImpl) {
  const fn = fetchImpl === undefined ? globalThis.fetch : fetchImpl;
  if (typeof fn !== "function") return unavailable();
  try {
    return await readForecast(fn, weatherUrl(coords));
  } catch {
    return unavailable();
  }
}

async function readForecast(fn, url) {
  const res = await fn(url, { signal: AbortSignal.timeout(FETCH_MS) });
  if (!res.ok) return unavailable();
  const data = await res.json();
  const temp = data?.current?.temperature_2m;
  if (temp === undefined) return unavailable();
  return { summary: `${temp} F` };
}

function weatherUrl(coords) {
  const lat = encodeURIComponent(coords.lat);
  const lon = encodeURIComponent(coords.lon);
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&temperature_unit=fahrenheit`;
}

function validCoords(coords) {
  if (!coords) return false;
  const lat = Number(coords.lat);
  const lon = Number(coords.lon);
  return Number.isFinite(lat) && Number.isFinite(lon);
}

function missingCoords() {
  return { summary: "Weather unavailable: missing coordinates" };
}

function unavailable() {
  return { summary: "Weather unavailable" };
}

const FETCH_MS = 8000;
