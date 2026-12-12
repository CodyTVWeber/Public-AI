import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { loadWeather } from "../../weather.mjs";

const COORDS = { lat: 0, lon: 0 };
const MISSING = "Weather unavailable: missing coordinates";
const DOWN = "Weather unavailable";

function okFetch(body) {
  const fn = async (url, opts) => {
    fn.last = { url, opts };
    return { ok: true, json: async () => body };
  };
  return fn;
}

describe("loadWeather", () => {
  test("fixture source does not call fetch", async () => {
    let called = 0;
    const fetch = async () => {
      called += 1;
      throw new Error("network");
    };
    const w = await loadWeather({ source: "fixture", pack: new URL("../../", import.meta.url).pathname, fetch });
    assert.equal(called, 0);
    assert.equal(w.summary, "City ST 54F clear");
  });

  test("missing coords keep the coordinates note", async () => {
    const w = await loadWeather({ source: "adapter", config: {}, fetch: okFetch({}) });
    assert.equal(w.summary, MISSING);
  });

  test("identity wx_lat/wx_lon request the forecast", async () => {
    const fetch = okFetch({ current: { temperature_2m: 54 } });
    const w = await loadWeather({
      source: "adapter",
      config: { identity: { wx_lat: 0, wx_lon: 0 } },
      fetch,
    });
    assert.match(fetch.last.url, /latitude=0/);
    assert.match(fetch.last.url, /daily=/);
    assert.match(fetch.last.url, /hourly=/);
    assert.match(fetch.last.url, /forecast_days=7/);
    assert.equal(w.summary, "54 F");
    assert.deepEqual(w.week, []);
    assert.deepEqual(w.rain, []);
  });

  test("invalid lat/lon keep the coordinates note", async () => {
    const w = await loadWeather({ source: "adapter", config: { coords: { lat: "x", lon: 1 } }, fetch: okFetch({}) });
    assert.equal(w.summary, MISSING);
  });

  test("requests fahrenheit and labels F", async () => {
    const fetch = okFetch({ current: { temperature_2m: 54 } });
    const w = await loadWeather({ source: "adapter", config: { coords: COORDS }, fetch });
    assert.match(fetch.last.url, /temperature_unit=fahrenheit/);
    assert.equal(/open-meteo|latitude/.test(w.summary), false);
    assert.equal(w.summary, "54 F");
    assert.equal(w.summary.includes("C"), false);
  });

  test("HTTP error is generic unavailable without url or coords", async () => {
    const fetch = async (url) => ({ ok: false, json: async () => ({}) });
    const w = await loadWeather({ source: "adapter", config: { coords: COORDS }, fetch });
    assert.equal(w.summary, DOWN);
    assert.equal(w.summary.includes("open-meteo"), false);
    assert.equal(String(w.summary).includes("0"), false);
  });

  test("missing fetch is generic unavailable", async () => {
    const w = await loadWeather({ source: "adapter", config: { coords: COORDS }, fetch: null });
    assert.equal(w.summary, DOWN);
  });

  test("abort is generic unavailable", async () => {
    const fetch = async () => {
      throw new DOMException("aborted", "AbortError");
    };
    const w = await loadWeather({ source: "adapter", config: { coords: COORDS }, fetch });
    assert.equal(w.summary, DOWN);
  });

  test("passes AbortSignal.timeout to fetch", async () => {
    const fetch = okFetch({ current: { temperature_2m: 10 } });
    await loadWeather({ source: "adapter", config: { coords: COORDS }, fetch });
    assert.equal(typeof fetch.last.opts.signal, "object");
  });
});
