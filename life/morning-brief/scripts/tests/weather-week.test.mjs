import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { rainOf, weekOf } from "../../weather-week.mjs";

const DAILY = {
  time: ["2026-12-10", "2026-12-11"],
  weather_code: [0, 80],
  temperature_2m_max: [46, 55],
  temperature_2m_min: [28, 41],
  precipitation_probability_max: [0, 50],
  wind_speed_10m_max: [5, 10],
  wind_direction_10m_dominant: [315, 180],
};

describe("weekOf", () => {
  test("maps daily slots", () => {
    const week = weekOf({ daily: DAILY });
    assert.equal(week.length, 2);
    assert.equal(week[0].name, "Today");
    assert.equal(week[0].high, 46);
    assert.equal(week[0].day_short, "Clear");
    assert.equal(week[0].wind_dir, "NW");
    assert.equal(week[1].date, "2026-12-11");
    assert.equal(week[1].day_short, "Rain Showers");
  });

  test("missing daily is empty", () => {
    assert.deepEqual(weekOf({}), []);
  });
});

describe("rainOf", () => {
  test("merges consecutive wet hours", () => {
    const rain = rainOf({
      hourly: {
        time: ["2026-12-12T13:00", "2026-12-12T14:00", "2026-12-12T15:00", "2026-12-16T16:00"],
        precipitation_probability: [40, 55, 60, 30],
        weather_code: [80, 81, 81, 80],
      },
    });
    assert.equal(rain.length, 2);
    assert.deepEqual(rain[0], {
      date: "2026-12-12",
      pop: 60,
      label: "Rain Showers",
      window: "1 PM–3 PM",
    });
    assert.equal(rain[1].window, "4 PM");
    assert.equal(rain[1].pop, 30);
  });

  test("drops hours under the pop floor", () => {
    const rain = rainOf({
      hourly: {
        time: ["2026-12-12T13:00"],
        precipitation_probability: [10],
        weather_code: [80],
      },
    });
    assert.deepEqual(rain, []);
  });
});
