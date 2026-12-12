import { readFileSync } from "node:fs";
import { hideRecurring } from "./hide-recurring.mjs";

export function visibleCalendar(job) {
  const days = rangeDays(job.date, WEEK_DAYS).map((iso) => ({
    date: monthDay(iso),
    events: hideRecurring(eventsOn(job.calendar, iso), job.hide),
  }));
  return { today: days[0]?.events ?? [], days, calendarMissing: Boolean(job.calendar.missing) };
}

export function loadCalendar(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { title: "calendar", days: [], missing: true };
  }
}

function eventsOn(calendar, iso) {
  const key = monthDay(iso);
  return calendar.days?.find((d) => d.date === key)?.events ?? [];
}

function monthDay(iso) {
  const [, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}`;
}

function rangeDays(iso, count) {
  return Array.from({ length: count }, (_, i) => addDays(iso, i));
}

function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}-${dd}`;
}

const WEEK_DAYS = 7;
