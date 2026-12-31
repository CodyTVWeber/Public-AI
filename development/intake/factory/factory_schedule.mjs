export function isDue(job) {
  const rule = parseTag(levelTag(job.tag, job.level));
  if (!rule || (job.level === 'quiet' && !QUIET_KINDS.includes(rule.kind))) return false;
  if (!job.lastRun) return true;
  if (rule.kind === HOURLY) return hourOf(job.now) > hourOf(job.lastRun);
  return localKey(job.lastRun) < latestSlot(rule, job.now);
}

export function parseTag(tag) {
  if (tag === HOURLY) return { kind: HOURLY };
  const [kind, value = ''] = String(tag).split('@');
  return TAG_PARSERS.get(kind)?.(value) || null;
}

export function chicagoDay(stamp) {
  return localKey(stamp).slice(0, DAY_LENGTH);
}

function levelTag(tag, level) {
  return level === 'maintenance' && tag === HOURLY ? MAINTENANCE_HOURLY : tag;
}

function dailyRule(value) {
  const hour = numberIn(value, HOURS);
  return hour === null ? null : { kind: 'daily', hour };
}

function weeklyRule(value) {
  const weekday = value.slice(0, WEEKDAY_LENGTH).toLowerCase();
  return WEEKDAYS.includes(weekday) ? { kind: WEEKLY, hour: 0, weekday } : null;
}

function monthlyRule(value) {
  const day = numberIn(value, MONTH_DAYS);
  return day === null ? null : { kind: MONTHLY, hour: 0, day };
}

function numberIn(value, [low, high]) {
  const number = Number(value);
  return /^\d{1,2}$/.test(value) && number >= low && number <= high ? number : null;
}

function hourOf(stamp) {
  return Math.floor(Date.parse(stamp) / MS_PER_HOUR);
}

function latestSlot(rule, now) {
  const today = localKey(now);
  const start = Date.parse(`${today.slice(0, DAY_LENGTH)}T00:00:00Z`);
  for (let back = 0; back <= LONGEST_GAP_DAYS; back++) {
    const date = new Date(start - back * MS_PER_DAY);
    const key = `${date.toISOString().slice(0, DAY_LENGTH)}T${String(rule.hour).padStart(2, '0')}`;
    if (matches(rule, date) && key <= today) return key;
  }
  return '';
}

function matches(rule, date) {
  if (rule.kind === WEEKLY) return WEEKDAYS[date.getUTCDay()] === rule.weekday;
  if (rule.kind !== MONTHLY) return true;
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return date.getUTCDate() === Math.min(rule.day, lastDay);
}

function localKey(stamp) {
  const parts = Object.fromEntries(FORMAT.formatToParts(new Date(stamp)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}`;
}

const HOURLY = 'hourly';
const WEEKLY = 'weekly';
const MONTHLY = 'monthly';
const TAG_PARSERS = new Map([['daily', dailyRule], [WEEKLY, weeklyRule], [MONTHLY, monthlyRule]]);
const HOURS = [0, 23];
const MONTH_DAYS = [1, 31];
const WEEKDAY_LENGTH = 3;
const PADDED = '2-digit';
const FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: PADDED,
  day: PADDED,
  hour: PADDED,
  hourCycle: 'h23',
});
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const QUIET_KINDS = [WEEKLY, MONTHLY];
const MAINTENANCE_HOURLY = 'daily@04';
const DAY_LENGTH = 10;
const LONGEST_GAP_DAYS = 62;
const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;
