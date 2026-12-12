#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { finding, parseSlide, splitSlides } from "./deck-parse.mjs";

const MAX_HEADLINE_WORDS = 8;
const PAGE_SLIDE = { number: 0 };
const PLACEHOLDER = /\{\{[A-Z][A-Z0-9_]*\}\}|\[[^\]\d\[][^\]\[]*\]/;
const CLICK_ADVANCE = /(?:document|window|body|slide|slides\w*)\s*\.addEventListener\(\s*['"]click['"]/;
const NAV_REQUIRED = ["keydown", "requestFullscreen", "location.hash", "dataset.notes"];

const USAGE = `Usage: deck-lint.mjs DECK.html
Prints JSON [{slide, rule, text}]. Rules: placeholder, headline-long, notes-missing,
data-source, nav-missing, nav-buttons-missing, click-advance, script-balance, id-missing, no-slides.
Exit: 0 clean, 1 violations, 2 usage`;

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
  if (slides.length === 0) return [finding(PAGE_SLIDE, "no-slides", "no section.slide found")];
  const perSlide = slides.flatMap((slide, index) => slideFindings(slide, index + 1));
  return [...perSlide, ...pageFindings(html)];
}

function pageFindings(html) {
  const found = [];
  const add = (rule, text) => found.push(finding(PAGE_SLIDE, rule, text));
  const scripts = (html.match(/<script[\s>]/g) || []).length;
  const closes = (html.match(/<\/script\s*>/g) || []).length;
  if (scripts !== closes) add("script-balance", `${scripts} open, ${closes} close`);
  for (const token of NAV_REQUIRED) if (!html.includes(token)) add("nav-missing", token);
  for (const label of ["Previous slide", "Next slide"]) {
    if (!new RegExp(`<button[^>]*aria-label="${label}"`).test(html)) add("nav-buttons-missing", label);
  }
  if (CLICK_ADVANCE.test(html)) add("click-advance", "click listener on page or slide");
  for (const [, id] of html.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    if (!html.includes(`id="${id}"`)) add("id-missing", id);
  }
  return found;
}

function slideFindings(html, number) {
  const slide = parseSlide(html, number);
  const found = [];
  const add = (rule, text) => found.push(finding(slide, rule, text));
  const placeholder = html.match(PLACEHOLDER);
  if (placeholder) add("placeholder", placeholder[0]);
  const words = slide.headline ? slide.headline.split(" ").length : 0;
  if (words > MAX_HEADLINE_WORDS) add("headline-long", `${words} words`);
  if (!/data-notes="[^"]+"/.test(html)) add("notes-missing", "no data-notes");
  const hasData = /<table|class="datum"/.test(html);
  const sourced = /class="src"|data-notes="[^"]*(source|illustrative)/i.test(html);
  if (hasData && !sourced) add("data-source", "data without source line or notes");
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
