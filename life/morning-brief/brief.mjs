#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { exitUsage as usage } from "../../shared/exit-usage.mjs";
import { loadCalendar, visibleCalendar } from "./calendar-days.mjs";
import { resolveConfig } from "./config-resolve.mjs";
import { loadHideConfig } from "./hide-recurring.mjs";
import { printPdf } from "./print.mjs";
import { renderBrief } from "./render.mjs";
import { filterTodos, loadRestDay } from "./rest-day.mjs";
import { loadTodos, withSuggestedTimes } from "./todos.mjs";
import { loadWeather } from "./weather.mjs";

const DESCRIPTION = `Usage: brief.mjs --out FILE [--date YYYY-MM-DD] [--no-print] [--rest-day FILE] [--source fixture|adapter] [--adapter FILE] [--renderer plain|styled] [--model FILE]
Write a morning brief PDF from to-dos, weather, and calendar.json.
Fixture source is the test seam. Print uses CUPS/lp from config.printer.
--renderer plain (default) draws Helvetica lines. styled draws the reportlab layout.
--model FILE skips fetch and renders that JSON model.
Exit: 0 ok, 1 print or adapter error, 2 usage.`;

const PACK = dirname(fileURLToPath(import.meta.url));

async function main() {
  const values = flags();
  if (values.help) {
    console.log(DESCRIPTION);
    return;
  }
  if (!values.out) usage("--out is required");
  const renderer = values.renderer ?? PLAIN;
  if (renderer !== PLAIN && renderer !== STYLED) usage("--renderer must be plain or styled");
  const config = resolveConfig(loadConfig(values.config));
  const model = await loadJob({ values, config, renderer });
  renderBrief(values.out, model);
  if (!values["no-print"]) printPdf(values.out, config);
}

async function loadJob(job) {
  if (job.values.model) return withTimes(modelFile(job));
  const source = job.values.source ?? "fixture";
  const date = job.values.date ?? isoToday();
  return withTimes({ ...await buildModel({ source, date, values: job.values, config: job.config }), renderer: job.renderer });
}

function withTimes(model) {
  if (!Array.isArray(model.todos)) return model;
  return { ...model, todos: withSuggestedTimes(model.todos) };
}

function modelFile(job) {
  const file = loadModelFile(job.values.model);
  return { ...file, renderer: job.values.renderer ?? file.renderer ?? PLAIN };
}

async function buildModel(job) {
  const todos = await readTodos(job);
  if (!todos) usage("--source must be fixture or adapter");
  const restPath = job.values[REST_DAY];
  const profile = restPath ? loadRestDay(restPath) : null;
  const shown = filterTodos(todos, { profile, weekday: weekdayOf(job.date) });
  const cal = weekCalendar(job);
  const weather = await loadWeather({ source: job.source, pack: PACK, config: job.config });
  return {
    date: job.date,
    weather,
    events: cal.today,
    days: cal.days,
    calendar: { days: cal.days },
    calendarMissing: cal.calendarMissing,
    todos: shown,
  };
}

function weekCalendar(job) {
  const calendar = loadCalendar(job.values.calendar ?? join(PACK, "fixtures/calendar.json"));
  const hide = job.values.hide ? loadHideConfig(job.values.hide) : { hide_title_patterns: [] };
  return visibleCalendar({ date: job.date, calendar, hide });
}

function loadModelFile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    process.stderr.write("brief: model is not JSON\n");
    process.exit(1);
  }
}

function weekdayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isoToday() {
  const n = new Date();
  const m = String(n.getMonth() + 1).padStart(2, "0");
  const d = String(n.getDate()).padStart(2, "0");
  return `${n.getFullYear()}-${m}-${d}`;
}

function loadConfig(path) {
  if (!path) return {};
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return {};
    if (err instanceof SyntaxError) failConfig();
    failConfig();
  }
}

async function readTodos(job) {
  try {
    return await loadTodos(todoJob(job));
  } catch (err) {
    failTodos(err);
  }
}

function todoJob(job) {
  return {
    source: job.source,
    pack: PACK,
    adapter: job.values.adapter,
    config: job.config,
    date: job.date,
  };
}

function failTodos(err) {
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
}

function failConfig() {
  process.stderr.write("brief: config is not JSON\n");
  process.exit(1);
}

function flags() {
  try {
    return readArgv();
  } catch (e) {
    usage(`${DESCRIPTION}\n${e.message}`);
  }
}

function readArgv() {
  return parseArgs({
    options: {
      date: strFlag(),
      out: strFlag(),
      "no-print": { type: "boolean" },
      [REST_DAY]: strFlag(),
      source: strFlag(),
      adapter: strFlag(),
      config: strFlag(),
      calendar: strFlag(),
      hide: strFlag(),
      renderer: strFlag(),
      model: strFlag(),
      help: { type: "boolean", short: "h" },
    },
  }).values;
}

function strFlag() {
  return { type: STR };
}

const REST_DAY = "rest-day";
const STR = "string";
const PLAIN = "plain";
const STYLED = "styled";
const running = fileURLToPath(import.meta.url) === process.argv[1];
if (running) main();
