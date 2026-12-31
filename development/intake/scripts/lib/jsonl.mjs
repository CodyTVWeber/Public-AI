export function parseRow(trimmed) {
  if (!trimmed) return null;
  return parseJsonObject(trimmed);
}

export function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseJsonObject(trimmed) {
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}
