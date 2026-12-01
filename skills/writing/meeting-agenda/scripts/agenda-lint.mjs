#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const PLACEHOLDER = /\{\{[A-Z][A-Z0-9_]*\}\}|\[[^\]\d\[][^\]\[]*\]/;
const TIME_RANGE = /(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/;
const EXTERNAL_URL = /\b(?:src|href|data|poster)\s*=\s*[\x22\x27]\s*(?:https?:)?\/\/|url\(\s*[\x22\x27]?\s*(?:https?:)?\/\/|@import\s+(?:url\()?[\x22\x27]?\s*(?:https?:)?\/\//i;
const HREF = /href=\x22#([^\x22]+)\x22/;
const HREF_ALL = /href=\x22#([^\x22]+)\x22/g;
const PIN_HREF = /<a href=\x22#(q\d+)\x22/g;
const ID_ALL = /\bid=\x22([^\x22]+)\x22/g;
const CARD = /<article class=\x22card\x22 id=\x22(q\d+)\x22>([\s\S]*?)<\/article>/g;
const CARD_NUM = /<span class=\x22num\x22>(\d+)<\/span>/;
const CARD_WHY = /<p class=\x22why\x22>[\s\S]*?\S[\s\S]*?<\/p>/;
const CARD_CHIP = /<span class=\x22chip[^\x22]*\x22>(Open|Answered)<\/span>/;

const MINUTES_PER_HOUR = 60;

const USAGE = `Usage: agenda-lint.mjs AGENDA.html
Prints JSON [{rule, text}]. Rules: placeholder, timebox-gap, timebox-total, agenda-link,
nav-link, pin-card, card-number, card-why, card-chip, discussion-missing, footer-ai,
external-asset, print-css, script-balance.
Exit: 0 clean, 1 findings, 2 usage`;

function main(args) {
  const help = args[0] === "-h" || args[0] === "--help";
  if (help) {
    console.log(USAGE);
    return 0;
  }
  if (args.length !== 1 || args[0].startsWith("-")) {
    console.error(USAGE);
    return 2;
  }
  const findings = lintAgenda(readFileSync(args[0], "utf8"));
  console.log(JSON.stringify(findings, null, 2));
  return findings.length === 0 ? 0 : 1;
}

function lintAgenda(html) {
  const body = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "");
  return [
    ...placeholderFindings(body),
    ...timeboxFindings(body),
    ...linkFindings(body),
    ...cardFindings(body),
    ...pageFindings(html, body),
  ];
}

function placeholderFindings(body) {
  const found = textOf(body).match(PLACEHOLDER);
  return found ? [{ rule: "placeholder", text: found[0] }] : [];
}

function timeboxFindings(body) {
  const meeting = range(textOf(firstMatch(body, /<p class=\x22meta\x22>[\s\S]*?<\/p>/)));
  const rows = agendaRows(body).filter(row => row.time);
  if (!meeting || rows.length === 0) return [{ rule: "timebox-total", text: "meta time range or agenda rows missing" }];
  return [...gapFindings(rows, meeting), ...totalFindings(rows, meeting)];
}

function linkFindings(body) {
  const ids = new Set([...body.matchAll(ID_ALL)].map(m => m[1]));
  const missing = (rule, hrefs) => hrefs.filter(h => !ids.has(h)).map(h => ({ rule, text: `#${h}` }));
  const navHrefs = [...firstMatch(body, /<nav[\s\S]*?<\/nav>/).matchAll(HREF_ALL)].map(m => m[1]);
  const agendaHrefs = agendaRows(body).map(row => row.link).filter(Boolean);
  const pins = [...body.matchAll(PIN_HREF)].map(m => m[1]);
  return [...missing("nav-link", navHrefs), ...missing("agenda-link", agendaHrefs), ...missing("pin-card", pins)];
}

function cardFindings(body) {
  return [...body.matchAll(CARD)].flatMap((card, i) => oneCardFindings(card, i + 1));
}

function pageFindings(html, body) {
  const found = [];
  const add = (rule, text) => found.push({ rule, text });
  if (!/<section id=\x22discussion\x22/.test(body)) add("discussion-missing", "no section id=discussion");
  if (!/\bAI\b/.test(textOf(firstMatch(body, /<footer>[\s\S]*?<\/footer>/)))) add("footer-ai", "footer must say an AI prepared it");
  const external = html.match(EXTERNAL_URL);
  if (external) add("external-asset", external[0]);
  if (/@media\s+print/.test(html)) add("print-css", "agenda is screen-shared, not printed");
  const opens = (html.match(/<script[\s>]/g) || []).length;
  const closes = (html.match(/<\/script\s*>/g) || []).length;
  if (opens !== closes) add("script-balance", `${opens} open, ${closes} close`);
  return found;
}

function gapFindings(rows, meeting) {
  return rows.flatMap((row, i) => {
    const expected = i === 0 ? meeting.start : rows[i - 1].time.end;
    if (row.time.start === expected) return [];
    return [{ rule: "timebox-gap", text: `row ${i + 1} starts at ${row.time.start} min, expected ${expected}` }];
  });
}

function totalFindings(rows, meeting) {
  const last = rows[rows.length - 1].time.end;
  if (last === meeting.end) return [];
  return [{ rule: "timebox-total", text: `rows end at ${last} min, meeting ends at ${meeting.end}` }];
}

function agendaRows(body) {
  const section = firstMatch(body, /<section id=\x22agenda\x22[\s\S]*?<\/section>/);
  const rows = section.match(/<tr>[\s\S]*?<\/tr>/g) || [];
  return rows.map(row => ({ time: range(textOf(row)), link: (row.match(HREF) || [])[1] }));
}

function oneCardFindings([, id, inner], expected) {
  const found = [];
  const add = (rule, text) => found.push({ rule, text: `${id}: ${text}` });
  const num = (inner.match(CARD_NUM) || [])[1];
  if (id !== `q${expected}` || num !== String(expected)) add("card-number", `expected ${expected}, found id ${id} number ${num}`);
  if (!CARD_WHY.test(inner)) add("card-why", "no why line");
  if (!CARD_CHIP.test(inner)) add("card-chip", "chip must read Open or Answered");
  return found;
}

function range(text) {
  const found = text.match(TIME_RANGE);
  return found ? { start: minutes(found[1], found[2]), end: minutes(found[3], found[4]) } : null;
}

function minutes(hours, mins) {
  return Number(hours) * MINUTES_PER_HOUR + Number(mins);
}

function firstMatch(text, pattern) {
  const found = text.match(pattern);
  return found ? found[0] : "";
}

function textOf(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/&[nm]dash;/g, "–").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
}

export { lintAgenda };

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
