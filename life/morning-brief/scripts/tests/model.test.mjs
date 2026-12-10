import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validModel, validateModel } from "../../model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = JSON.parse(readFileSync(join(HERE, "../../fixtures/styled-model.json"), "utf8"));

function base() {
  return {
    date: "2026-12-10",
    weather: { summary: "46 F Sunny" },
    todos: [{ id: "a", text: "Replace kitchen faucet cartridge" }],
  };
}

describe("validateModel", () => {
  test("styled fixture is valid", () => {
    assert.equal(validModel(FIXTURE), true);
  });

  test("plain sheet with summary only is valid", () => {
    assert.equal(validModel(base()), true);
  });

  test("missing date", () => {
    const model = base();
    delete model.date;
    assert.deepEqual(validateModel(model), ["date"]);
  });

  test("renderer other than plain or styled", () => {
    assert.deepEqual(validateModel({ ...base(), renderer: "html" }), ["renderer"]);
  });

  test("weather week date must be ISO", () => {
    const model = base();
    model.weather.week = [{ date: "12/10" }];
    assert.deepEqual(validateModel(model), ["weather.week.0.date"]);
  });

  test("todo score must be a finite number", () => {
    const model = base();
    model.todos[0].score = "88";
    assert.deepEqual(validateModel(model), ["todos.0.score"]);
  });

  test("todo day must be ISO", () => {
    const model = base();
    model.todos[0].day = "Friday";
    assert.deepEqual(validateModel(model), ["todos.0.day"]);
  });

  test("hire_out cost must be a string", () => {
    const model = base();
    model.todos[0].hire_out = { cost: 250 };
    assert.deepEqual(validateModel(model), ["todos.0.hire_out"]);
  });

  test("held may be a reason string", () => {
    const model = base();
    model.todos[0].held = "waiting on HOA approval";
    assert.equal(validModel(model), true);
  });

  test("todo suggested_time must be an enum value", () => {
    const model = base();
    model.todos[0].suggested_time = "noon";
    assert.deepEqual(validateModel(model), ["todos.0.suggested_time"]);
  });

  test("calendar days must be an array", () => {
    assert.deepEqual(validateModel({ ...base(), calendar: { days: {} } }), ["calendar"]);
  });
});
