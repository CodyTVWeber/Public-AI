export function classifyUrgency(dueDate, todayIso) {
  const due = epochDay(dueDate);
  const today = epochDay(todayIso);
  if (due == null || today == null) return LATER;
  const delta = due - today;
  if (delta < 0) return OVERDUE;
  if (delta === 0) return TODAY;
  if (delta <= WEEK_MAX) return WEEK;
  return LATER;
}

export function urgencyLabel(kind) {
  return LABEL[kind] ?? LABEL[LATER];
}

export function formatQueueDate(iso) {
  const day = epochParts(iso);
  if (!day) return "";
  const week = WEEKDAYS[new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()];
  return `${week} ${pad2(day.m)}/${pad2(day.d)}/${day.y}`;
}

export function dueText(due) {
  const day = epochParts(due);
  if (!day) return "";
  return `${pad2(day.m)}/${pad2(day.d)}`;
}

export function epochDay(value) {
  const parts = epochParts(value);
  if (!parts) return null;
  return Date.UTC(parts.y, parts.m - 1, parts.d) / MS_DAY;
}

export function epochParts(value) {
  const m = String(value ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

const OVERDUE = "overdue";
const TODAY = "today";
const WEEK = "week";
const LATER = "later";
const WEEK_MAX = 7;
const MS_DAY = 86400000;
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const LABEL = { overdue: "OVERDUE", today: "TODAY", week: "THIS WK", later: "LATER" };
