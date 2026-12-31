export function logRowsFromGroups(groups = {}) {
  return [
    ...mappedRows(groups.app, appRow),
    ...mappedRows(groups.functions, functionRow),
    ...mappedRows(groups.edge, edgeRow),
    ...mappedRows(groups.postgres, postgresRow),
  ];
}

function mappedRows(rows, mapOne) {
  return (Array.isArray(rows) ? rows : []).map(mapOne).filter(Boolean);
}

function appRow(row) {
  if (!isRow(row)) return null;
  return levelMessageRow({
    level: row.level,
    message: truncateMessage(row.message),
    service: 'app',
    stamp: row.created_at || row.occurred_at,
  });
}

function functionRow(row) {
  if (!isRow(row)) return null;
  return levelMessageRow({ level: row.level, message: row.message, service: 'function', stamp: row.last_ts });
}

function edgeRow(row) {
  if (!isRow(row)) return null;
  const pathname = String(row.pathname || '');
  const status = String(row.status || '');
  if (!pathname && !status) return null;
  return { level: 'error', message: `${pathname}:${status}`.replace(/^:/, ''), service: 'edge', occurred_at: stampOf(row.last_ts) };
}

function postgresRow(row) {
  if (!isRow(row)) return null;
  const message = String(row.message || '').trim();
  if (!message) return null;
  return { level: 'error', message, service: 'postgres', occurred_at: stampOf(row.last_ts) };
}

function levelMessageRow({ level, message, service, stamp }) {
  const normalized = normalizeLevel(level);
  const text = String(message || '').trim();
  if (!text || !normalized) return null;
  return { level: normalized, message: text, service, occurred_at: stampOf(stamp) };
}

function truncateMessage(value, max = MESSAGE_MAX) {
  const textValue = String(value || '');
  return textValue.length <= max ? textValue : textValue.slice(0, max);
}

function isRow(row) {
  return Boolean(row) && typeof row === 'object';
}

function normalizeLevel(value) {
  const level = String(value || '').trim().toLowerCase();
  if (level === 'error') return 'error';
  if (level === 'warn' || level === 'warning') return 'warn';
  return '';
}

function stampOf(value) {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString();
  return '';
}

const MESSAGE_MAX = 240;
