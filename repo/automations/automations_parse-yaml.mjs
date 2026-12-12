import { parseInline } from './automations_parse-scalar.mjs';
import { fail, YamlError } from './automations_yaml-error.mjs';

export { YamlError };

export function parseYaml(text) {
  const cursor = new LineCursor(toLines(text));
  const first = cursor.peek();
  if (!first) fail(0, 'empty document');
  if (first.indent !== 0) fail(first.no, 'document must start at column 0');
  const value = parseBlock(cursor, 0);
  const rest = cursor.peek();
  if (rest) fail(rest.no, MISPLACED);
  return value;
}

function toLines(text) {
  const lines = [];
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, index) => {
    const line = toLine(raw, index + 1);
    if (line) lines.push(line);
  });
  return lines;
}

function toLine(raw, no) {
  const content = stripComment(raw).trimEnd();
  if (content.trim() === '') return null;
  const indent = /^ */.exec(raw)[0].length;
  if (raw[indent] === '\t') fail(no, 'tab indentation');
  if (content === '---' || content === '...') fail(no, 'document markers are not supported');
  return { no, indent, content: content.slice(indent) };
}

function stripComment(raw) {
  let quote = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      const skip = escapeWidth(quote, raw.slice(i, i + 2));
      if (skip) i += skip;
      else if (ch === quote) quote = null;
    } else if ((ch === '"' || ch === "'") && opensQuote(raw, i)) quote = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(raw[i - 1]))) return raw.slice(0, i);
  }
  return raw;
}

function escapeWidth(quote, pair) {
  if (quote === '"') return pair[0] === '\\' ? 1 : 0;
  return pair === "''" ? 1 : 0;
}

function opensQuote(raw, i) {
  const before = raw.slice(0, i).trimEnd();
  return before === '' || QUOTE_OPENERS.has(before.at(-1)) || /\s/.test(raw[i - 1]);
}

function parseBlock(cursor, indent) {
  const line = cursor.peek();
  return isSequenceItem(line.content) ? parseSequence(cursor, indent) : parseMapping(cursor, indent);
}

function parseMapping(cursor, indent) {
  const result = {};
  for (let line = cursor.peek(); line && line.indent >= indent && !isSequenceItem(line.content); line = cursor.peek()) {
    if (line.indent > indent) fail(line.no, MISPLACED);
    const [key, value] = readEntry(cursor, line);
    if (Object.hasOwn(result, key)) fail(line.no, `duplicate key ${key}`);
    result[key] = value;
  }
  return result;
}

function readEntry(cursor, line) {
  const entry = splitKey(line);
  if (BLOCKED_KEYS.has(entry.key)) fail(line.no, `key ${entry.key} is not allowed`);
  cursor.next();
  const value = entry.rest ? parseInline(entry.rest, line.no) : parseChild(cursor, line);
  return [entry.key, value];
}

function splitKey(line) {
  const match = PLAIN_KEY.exec(line.content) ?? QUOTED_KEY.exec(line.content);
  if (!match) fail(line.no, 'expected "key: value"');
  return { key: match[1], rest: match[2]?.trim() };
}

function parseChild(cursor, parent) {
  const next = cursor.peek();
  if (!next || next.indent <= parent.indent) return null;
  return parseBlock(cursor, next.indent);
}

function parseSequence(cursor, indent) {
  const items = [];
  for (let line = cursor.peek(); line && line.indent >= indent; line = cursor.peek()) {
    if (line.indent > indent || !isSequenceItem(line.content)) fail(line.no, MISPLACED);
    items.push(parseItem(cursor, line));
  }
  return items;
}

function parseItem(cursor, line) {
  const rest = line.content.slice(1).trim();
  if (rest === '') {
    cursor.next();
    return parseChild(cursor, line);
  }
  if (!looksLikeEntry(rest)) {
    cursor.next();
    return parseInline(rest, line.no);
  }
  const indent = line.indent + line.content.length - line.content.slice(1).trimStart().length;
  cursor.replaceCurrent({ no: line.no, indent, content: rest });
  return parseMapping(cursor, indent);
}

function isSequenceItem(content) {
  return content === '-' || content.startsWith('- ');
}

function looksLikeEntry(text) {
  return PLAIN_KEY.test(text) || QUOTED_KEY.test(text);
}

class LineCursor {
  constructor(lines) {
    this.lines = lines;
    this.pos = 0;
  }

  peek() {
    return this.lines[this.pos];
  }

  next() {
    this.pos++;
  }

  replaceCurrent(line) {
    this.lines[this.pos] = line;
  }
}

const MISPLACED = 'unexpected indentation';
const PLAIN_KEY = /^([A-Za-z0-9_.$-]+):(?:\s+(.*))?$/;
const QUOTED_KEY = /^"([^"\\]*)":(?:\s+(.*))?$/;
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const QUOTE_OPENERS = new Set([':', '-', '[', ',']);
