const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const ISO_DATE_LEN = 10;
const SCHEDULE_WEEKLY = "weekly";
const SCHEDULE_DAILY = "daily";
const SCHEDULES = new Set([SCHEDULE_DAILY, SCHEDULE_WEEKLY]);

export function windowFor(nowInput, scheduleInput) {
  const now = parseNow(nowInput);
  const schedule = resolveSchedule(scheduleInput);
  if (schedule === SCHEDULE_DAILY) return dailyWindow(now);
  return weeklyWindow(now);
}

export function previousWindow(current) {
  const span = current.schedule === SCHEDULE_DAILY ? DAY_MS : WEEK_MS;
  const startMs = Date.parse(current.start) - span;
  return windowFor(new Date(startMs).toISOString(), current.schedule);
}

export function inWindow(iso, window) {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return ms >= Date.parse(window.start) && ms < Date.parse(window.end);
}

export function resolveSchedule(value) {
  const schedule = typeof value === "string" ? value.trim().toLowerCase() : "";
  return SCHEDULES.has(schedule) ? schedule : SCHEDULE_WEEKLY;
}

function dailyWindow(now) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start.getTime() + DAY_MS);
  return {
    schedule: SCHEDULE_DAILY,
    id: start.toISOString().slice(0, ISO_DATE_LEN),
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function weeklyWindow(now) {
  const day = now.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayOffset));
  const end = new Date(start.getTime() + WEEK_MS);
  return {
    schedule: SCHEDULE_WEEKLY,
    id: isoWeekId(start),
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function isoWeekId(monday) {
  const thursday = new Date(monday.getTime() + 3 * DAY_MS);
  const year = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = 1 + Math.floor((thursday - yearStart) / WEEK_MS);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

function parseNow(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value);
  if (typeof value === "string" && value.trim() !== "") {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return new Date(ms);
  }
  return new Date();
}
