import { filterAsks } from '../../../shared/bias-to-action_filter-asks.mjs';

const OPEN = 'Open questions';

export function sections(text) {
  const out = {};
  let name = null;
  let fenced = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fenced = !fenced;
    const m = !fenced && line.match(/^## (.+)$/);
    if (m) name = m[1].trim();
    else if (name && !fenced) (out[name] ??= []).push(line);
  }
  return out;
}

export function bullets(lines = []) {
  return lines.map((l) => l.trim()).filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
}

export function plain(lines = []) {
  return lines.map((l) => l.trim()).filter(Boolean);
}

export function criteria(lines) {
  return bullets(lines).map((b) => b.replace(/^AC-\d+:\s*/, ''));
}

export function questions(parts) {
  const all = parts.flatMap((p) => bullets(p[OPEN]));
  return filterAsks([...new Set(all)]).open;
}

export function blocking(parts) {
  return questions(parts).filter((q) => q.startsWith('(blocking)'));
}

export function designRows(lines = []) {
  return lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && !/^\|[\s|:-]*$/.test(l) && !/^\| *Source /.test(l))
    .map((l) => l.split('|').map((c) => c.trim()).slice(1, -1))
    .filter((c) => c.length >= 2)
    .map((c) => `- ${c[0]} (${c[1]})`);
}

export function field(text, name) {
  const m = text.match(new RegExp(`^${name}: *(.*)$`, 'm'));
  return m ? m[1].trim() : '';
}

export function title(...texts) {
  const blob = texts.filter(Boolean).join('\n');
  const m = blob.match(/^# (?:Spec|Alignment|Brief): (.+)$/m);
  return m ? m[1].trim() : '';
}

export function numbered(items) {
  return items.map((t, i) => `${i + 1}. ${t}`);
}

export function block(heading, lines) {
  return lines.length ? [`## ${heading}`, '', ...lines, ''] : [];
}
