#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MAX_HEADLINE_WORDS = 8;
const SLIDE_SPLIT = /(?=<section class="slide)/;
const PLACEHOLDER = /\{\{[A-Z][A-Z0-9_]*\}\}|\[[^\]\d\[][^\]\[]*\]/;
const NAV_REQUIRED = ["keydown", "requestFullscreen", "location.hash", "dataset.notes"];

const USAGE = `Usage: deck-lint.mjs DECK.html
Prints JSON [{slide, rule, text}]. Rules: placeholder, headline-long, notes-missing,
data-source, nav-missing, script-balance, id-missing, no-slides.
Exit: 0 clean, 1 violations, 2 usage`;

const stripMarkup = html => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const withoutCode = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "");

function main(args) {
  if (args.length !== 1 || args[0].startsWith("-")) {
    console.error(USAGE);
    return args[0] === "-h" || args[0] === "--help" ? 0 : 2;
  }
  const findings = lintDeck(readFileSync(args[0], "utf8"));
  console.log(JSON.stringify(findings, null, 2));
  return findings.length === 0 ? 0 : 1;
}

export function lintDeck(html) {
  const slides = splitSlides(html);
  if (slides.length === 0) return [{ slide: 0, rule: "no-slides", text: "no section.slide found" }];
  const perSlide = slides.flatMap((slide, index) => slideFindings(slide, index + 1));
  return [...perSlide, ...pageFindings(html)];
}

function pageFindings(html) {
  const found = [];
  const add = (rule, text) => found.push({ slide: 0, rule, text });
  const scripts = (html.match(/<script[\s>]/g) || []).length;
  const closes = (html.match(/<\/script\s*>/g) || []).length;
  if (scripts !== closes) add("script-balance", `${scripts} open, ${closes} close`);
  for (const token of NAV_REQUIRED) if (!html.includes(token)) add("nav-missing", token);
  for (const [, id] of html.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    if (!html.includes(`id="${id}"`)) add("id-missing", id);
  }
  return found;
}

function slideFindings(slide, number) {
  const found = [];
  const add = (rule, text) => found.push({ slide: number, rule, text });
  const placeholder = slide.match(PLACEHOLDER);
  if (placeholder) add("placeholder", placeholder[0]);
  const words = headlineWords(slide);
  if (words > MAX_HEADLINE_WORDS) add("headline-long", `${words} words`);
  if (!/data-notes="[^"]+"/.test(slide)) add("notes-missing", "no data-notes");
  const hasData = /<table|class="datum"/.test(slide);
  const sourced = /class="src"|data-notes="[^"]*(source|illustrative)/i.test(slide);
  if (hasData && !sourced) add("data-source", "data without source line or notes");
  return found;
}

function headlineWords(slide) {
  const heading = slide.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/);
  if (!heading) return 0;
  const text = stripMarkup(heading[1].replace(/<small[\s\S]*?<\/small>/g, ""));
  return text ? text.split(" ").length : 0;
}

function splitSlides(html) {
  return withoutCode(html).split(SLIDE_SPLIT).filter(part => part.startsWith("<section"));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
