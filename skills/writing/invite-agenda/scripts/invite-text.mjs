#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MINUTES_PER_HOUR = 60;
const MAX_LINES = 30;
const TIME_RANGE = /(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/;
const PLACEHOLDER = /\{\{[A-Z][A-Z0-9_]*\}\}|\[[^\]\d\[][^\]\[]*\]/;
const TITLE = /<h1>([\s\S]*?)<\/h1>/;
const META = /<p class=\x22meta\x22>([\s\S]*?)<\/p>/;
const GOAL = /<p class=\x22goal\x22>([\s\S]*?)<\/p>/;
const AGENDA = /<section id=\x22agenda\x22[\s\S]*?<\/section>/;
const ROWS = /<tr>[\s\S]*?<\/tr>/g;
const CELLS = /<td[^>]*>([\s\S]*?)<\/td>/g;
const CARDS = /<article class=\x22card\x22 id=\x22q\d+\x22>([\s\S]*?)<\/article>/g;
const CARD_QUESTION = /<h3>([\s\S]*?)<\/h3>/;
const CARD_ANSWERED = /<span class=\x22chip done\x22>Answered<\/span>/;
const INLINE_TAG = /<\/?(?:code|b|i|em|strong|span|a|small|u|mark)\b[^>]*>/g;
const ENTITIES = { "&ndash;": "-", "&mdash;": "-", "&middot;": "|", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'", "&nbsp;": " " };

const USAGE = `Usage: invite-text.mjs [--link URL] AGENDA.html
Prints a plain-text invite agenda derived from a meeting-agenda page.
Exit: 0 ok, 1 page not ready (placeholders, timeboxes off, too long), 2 usage`;

function main(args) {
  const parsed = parseArgs(args);
  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }
  if (!parsed.file) {
    console.error(USAGE);
    return 2;
  }
  const result = inviteText(readFileSync(parsed.file, "utf8"), parsed.link);
  if (result.problems.length > 0) {
    console.error(result.problems.join("\n"));
    return 1;
  }
  console.log(result.text);
  return 0;
}

function inviteText(html, link) {
  const page = parsePage(html);
  const problems = pageProblems(html, page);
  const lines = [
    page.title,
    page.when,
    "",
    page.goal,
    "",
    ...page.rows.map(rowLine),
    ...questionLines(page.questions),
    ...(link ? ["", `Pre-read: ${link}`] : []),
  ];
  if (lines.length > MAX_LINES) problems.push(`${lines.length} lines; the invite must fit one screen (${MAX_LINES})`);
  return { text: lines.join("\n"), problems };
}

function parsePage(html) {
  const meta = plain(capture(html, META));
  return {
    title: plain(capture(html, TITLE)),
    when: meta.split(" | ").slice(0, 2).join(" | ").replace(" | ", ", "),
    meetingMinutes: durationOf(meta),
    goal: plain(capture(html, GOAL)),
    rows: agendaRows(html),
    questions: openQuestions(html),
  };
}

function pageProblems(html, page) {
  const problems = [];
  if (PLACEHOLDER.test(plain(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "")))) problems.push("page still has [placeholders]");
  const total = page.rows.reduce((sum, row) => sum + row.minutes, 0);
  if (page.rows.length === 0 || total !== page.meetingMinutes) problems.push(`timeboxes sum to ${total} min, meeting is ${page.meetingMinutes} min`);
  return problems;
}

function rowLine(row) {
  return `${row.start}  ${row.topic} (${row.minutes} min): ${row.purpose}`;
}

function questionLines(questions) {
  if (questions.length === 0) return [];
  return ["", "Questions:", ...questions.map((q, i) => `${i + 1}. ${q}`)];
}

function agendaRows(html) {
  const rows = (html.match(AGENDA) || [""])[0].match(ROWS) || [];
  return rows.map(rowCells).filter(Boolean);
}

function rowCells(row) {
  const [time, topic, purpose] = [...row.matchAll(CELLS)].map(m => plain(m[1]));
  const found = (time || "").match(TIME_RANGE);
  if (!found) return null;
  const minutes = toMinutes(found[3], found[4]) - toMinutes(found[1], found[2]);
  return { start: `${found[1]}:${found[2]}`, minutes, topic: topic.replace(/^\d+\.\s*/, ""), purpose };
}

function openQuestions(html) {
  return [...html.matchAll(CARDS)]
    .filter(([, inner]) => !CARD_ANSWERED.test(inner))
    .map(([, inner]) => plain(capture(inner, CARD_QUESTION)));
}

function durationOf(meta) {
  const found = meta.match(TIME_RANGE);
  return found ? toMinutes(found[3], found[4]) - toMinutes(found[1], found[2]) : 0;
}

function toMinutes(hours, mins) {
  return Number(hours) * MINUTES_PER_HOUR + Number(mins);
}

function capture(text, pattern) {
  const found = text.match(pattern);
  return found ? found[1] : "";
}

function plain(html) {
  const decoded = html.replace(INLINE_TAG, "").replace(/<[^>]+>/g, " ").replace(/&[#a-z0-9]+;/g, entity => ENTITIES[entity] ?? " ");
  return decoded.replace(/\s+/g, " ").trim();
}

function parseArgs(args) {
  const parsed = { help: false, link: "", file: "" };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-h" || args[i] === "--help") parsed.help = true;
    else if (args[i] === "--link") parsed.link = args[++i] || "";
    else if (!parsed.file) parsed.file = args[i];
  }
  return parsed;
}

export { inviteText };

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
