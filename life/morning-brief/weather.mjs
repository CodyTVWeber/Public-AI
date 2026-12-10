import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig } from "./config-resolve.mjs";
import { rainOf, weekOf } from "./weather-week.mjs";

export async function loadWeather(ctx) {
  if (ctx.source === "fixture") return readFixture(ctx.pack);
  const coords = resolveConfig(ctx.config).coords;
  if (!coords) return missingCoords();
  return liveWeather(coords, ctx.fetch);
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
  return { summary: `${temp} F`, week: weekOf(data), rain: rainOf(data), alerts: [] };
}

function weatherUrl(coords) {
  const lat = encodeURIComponent(coords.lat);
  const lon = encodeURIComponent(coords.lon);
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&daily=${DAILY}&hourly=${HOURLY}&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=${FORECAST_DAYS}&timezone=auto`;
}

function missingCoords() {
  return { summary: "Weather unavailable: missing coordinates" };
}

function unavailable() {
  return { summary: "Weather unavailable" };
}

const FETCH_MS = 8000;
const FORECAST_DAYS = 7;
const DAILY = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant";
const HOURLY = "precipitation_probability,weather_code,wind_speed_10m";
