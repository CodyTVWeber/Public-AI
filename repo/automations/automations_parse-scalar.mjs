import { fail } from './automations_yaml-error.mjs';

export function parseInline(text, no) {
  if (text === '[]') return [];
  if (text === '{}') return {};
  if (text.startsWith('[') && text.endsWith(']')) return splitFlowItems(text.slice(1, -1)).map((item) => parseScalar(item, no));
  return parseScalar(text, no);
}

function splitFlowItems(inner) {
  const items = [];
  let current = '';
  let quote = null;
  for (const ch of inner) {
    if (ch === ',' && !quote) {
      items.push(current);
      current = '';
      continue;
    }
    current += ch;
    if (ch === '"' || ch === "'") quote = quote === ch ? null : quote ?? ch;
  }
  items.push(current);
  return items.map((item) => item.trim());
}

function parseScalar(text, no) {
  if (text === '') fail(no, 'empty value in list');
  if (text.startsWith('"')) return parseDoubleQuoted(text, no);
  if (text.startsWith("'")) return parseSingleQuoted(text, no);
  if (UNSUPPORTED_START.has(text[0])) fail(no, `unsupported or unquoted value starting with ${text[0]}; quote it`);
  if (text.includes(': ')) fail(no, 'quote values that contain ": "');
  return parsePlain(text);
}

function parseDoubleQuoted(text, no) {
  try {
    const value = JSON.parse(text);
    if (typeof value === 'string') return value;
  } catch {
    fail(no, BAD_DOUBLE);
  }
  return fail(no, BAD_DOUBLE);
}

function parseSingleQuoted(text, no) {
  if (text.length < 2 || !text.endsWith("'")) fail(no, BAD_SINGLE);
  const inner = text.slice(1, -1);
  if (/(^|[^'])'([^']|$)/.test(inner)) fail(no, BAD_SINGLE);
  return inner.replaceAll("''", "'");
}

function parsePlain(text) {
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text === 'null' || text === '~') return null;
  if (INT_PATTERN.test(text) || FLOAT_PATTERN.test(text)) return Number(text);
  return text;
}

const BAD_DOUBLE = 'bad double-quoted string';
const BAD_SINGLE = 'bad single-quoted string';
const UNSUPPORTED_START = new Set(['&', '*', '!', '|', '>', '%', '@', '`', '[', '{']);
const INT_PATTERN = /^-?(0|[1-9]\d*)$/;
const FLOAT_PATTERN = /^-?(0|[1-9]\d*)\.\d+$/;
