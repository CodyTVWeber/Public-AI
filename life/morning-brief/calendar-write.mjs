#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { exitUsage as usage } from "../../shared/exit-usage.mjs";

const DESCRIPTION = `Usage: calendar-write.mjs --ics FILE --out FILE
Parse ICS or CalDAV export text into a calendar.json document.
Does not expand RRULE series. Recurring is true when RRULE or RECURRENCE-ID is present.
Exit: 0 ok, 2 usage.`;

function main() {
  const values = flags();
  if (values.help) {
    console.log(DESCRIPTION);
    return;
  }
  if (!values.ics || !values.out) usage("--ics and --out are required");
  writeOut(values.out, parseIcs(readIcs(values.ics)));
}

function parseIcs(text) {
  const events = vevents(unfold(text)).map(eventFromBlock).filter(Boolean);
  return { title: "calendar", days: groupDays(events) };
}

function readIcs(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    process.stderr.write("calendar-write: cannot read --ics\n");
    process.exit(1);
  }
}

function writeOut(path, doc) {
  try {
    writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`);
  } catch {
    process.stderr.write("calendar-write: cannot write --out\n");
    process.exit(1);
  }
}

function flags() {
  try {
    return readArgv();
  } catch (e) {
    failFlags(e);
  }
}

function failFlags(err) {
  usage(`${DESCRIPTION}\n${err.message}`);
}

function readArgv() {
  return parseArgs({
    options: {
      ics: { type: "string" },
      out: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  }).values;
}

function unfold(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function vevents(text) {
  const blocks = [];
  let cur = null;
  for (const line of text.split("\n")) {
    if (line === "BEGIN:VEVENT") cur = [];
    else if (line === "END:VEVENT") {
      if (cur) blocks.push(cur);
      cur = null;
    } else if (cur) cur.push(line);
  }
  return blocks;
}

function eventFromBlock(lines) {
  const props = propsFromLines(lines);
  const title = (props.SUMMARY?.value ?? "").trim();
  if (!title) return null;
  const start = props.DTSTART;
  return {
    title,
    time: clock(start),
    place: props.LOCATION?.value ?? "",
    allday: isAllDay(start),
    canceled: isCanceled(props),
    date: monthDay(start?.value),
    ...recurringField(props),
  };
}

function propsFromLines(lines) {
  const props = {};
  for (const line of lines) {
    const parsed = parseLine(line);
    if (parsed) props[parsed.name] = parsed;
  }
  return props;
}

function parseLine(line) {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const meta = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...rest] = meta.split(";");
  const params = Object.fromEntries(rest.map((p) => p.split("=")));
  return { name, value, params };
}

function recurringField(props) {
  if (props.RRULE || props["RECURRENCE-ID"]) return { recurring: true };
  return {};
}

function isCanceled(props) {
  return (props.STATUS?.value ?? "").toUpperCase() === "CANCELLED";
}

function clock(start) {
  if (!start || isAllDay(start)) return "";
  const m = /^\d{8}T(\d{2})(\d{2})/.exec(start.value);
  return m ? `${m[1]}:${m[2]}` : "";
}

function isAllDay(start) {
  if (!start) return false;
  if ((start.params.VALUE ?? "").toUpperCase() === "DATE") return true;
  return start.value.length === DATE_ONLY_LEN && /^\d+$/.test(start.value);
}

function monthDay(raw) {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(raw ?? "");
  if (!m) return "";
  return `${Number(m[2])}/${Number(m[3])}`;
}

function groupDays(events) {
  const map = new Map();
  for (const event of events) {
    const date = event.date;
    if (!map.has(date)) map.set(date, []);
    map.get(date).push(stripDate(event));
  }
  return [...map.entries()].map(([date, list]) => ({ date, events: list }));
}

function stripDate(event) {
  const { date, ...rest } = event;
  return rest;
}

const DATE_ONLY_LEN = 8;
const running = fileURLToPath(import.meta.url) === process.argv[1];
if (running) main();
