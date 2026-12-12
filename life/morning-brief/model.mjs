import { SUGGESTED_TIMES } from "./todos.mjs";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STR = "string";

export function validModel(model) {
  return validateModel(model).length === 0;
}

export function validateModel(model) {
  if (!plain(model)) return ["model"];
  return [
    ...field("date", isoDate(model.date)),
    ...field("renderer", rendererOk(model.renderer)),
    ...weatherErrors(model.weather),
    ...todoErrors(model.todos),
    ...calendarErrors(model),
  ];
}

function weatherErrors(weather) {
  if (!plain(weather)) return ["weather"];
  const errors = [];
  if (typeof weather.summary !== STR) errors.push("weather.summary");
  if (weather.week !== undefined && !Array.isArray(weather.week)) errors.push("weather.week");
  if (weather.rain !== undefined && !Array.isArray(weather.rain)) errors.push("weather.rain");
  for (const [i, day] of list(weather.week).entries()) {
    if (!plain(day) || !isoDate(day.date)) errors.push(`weather.week.${i}.date`);
  }
  for (const [i, row] of list(weather.rain).entries()) {
    if (!plain(row) || !isoDate(row.date) || typeof row.window !== STR) errors.push(`weather.rain.${i}`);
  }
  return errors;
}

function todoErrors(todos) {
  if (!Array.isArray(todos)) return ["todos"];
  return todos.flatMap((todo, i) => oneTodo(todo, i));
}

function oneTodo(todo, i) {
  if (!plain(todo) || typeof todo.id !== STR || typeof todo.text !== STR) return [`todos.${i}`];
  const errors = [];
  if (todo.score !== undefined && !numberOrNull(todo.score)) errors.push(`todos.${i}.score`);
  if (todo.day_tag !== undefined && typeof todo.day_tag !== STR) errors.push(`todos.${i}.day_tag`);
  if (todo.day !== undefined && !isoDate(todo.day)) errors.push(`todos.${i}.day`);
  if (todo.held !== undefined && !heldOk(todo.held)) errors.push(`todos.${i}.held`);
  if (todo.hire_out !== undefined && !hireOk(todo.hire_out)) errors.push(`todos.${i}.hire_out`);
  if (todo.suggested_time !== undefined && !timeOk(todo.suggested_time)) errors.push(`todos.${i}.suggested_time`);
  return errors;
}

function calendarErrors(model) {
  const errors = [];
  if (model.events !== undefined && !Array.isArray(model.events)) errors.push("events");
  if (model.days !== undefined && !Array.isArray(model.days)) errors.push("days");
  const calendar = model.calendar;
  if (calendar === undefined) return errors;
  if (!plain(calendar) || (calendar.days !== undefined && !Array.isArray(calendar.days))) errors.push("calendar");
  return errors;
}

function rendererOk(value) {
  return value === undefined || value === "plain" || value === "styled";
}

function hireOk(hire) {
  return plain(hire) && (hire.cost === undefined || typeof hire.cost === STR)
    && (hire.note === undefined || typeof hire.note === STR)
    && (hire.detail === undefined || typeof hire.detail === STR);
}

function heldOk(value) {
  return value === true || typeof value === STR;
}

function timeOk(value) {
  return SUGGESTED_TIMES.includes(value);
}

function numberOrNull(value) {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isoDate(value) {
  return typeof value === STR && ISO.test(value);
}

function plain(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function field(name, ok) {
  return ok ? [] : [name];
}
