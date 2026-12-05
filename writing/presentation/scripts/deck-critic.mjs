#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { splitSlides, parseSlide, tableRows, finding } from "./deck-parse.mjs";
import { duplicateFindings } from "./deck-similar.mjs";

const MIN_DETAIL_SLIDES = 2;
const MIN_NUMERIC_SHARE = 0.5;
const SECTION = "section";
const HERO = "hero";
const MIN_STORY_SLIDES = 6;
const PROOF_WINDOW = 4;

const SEQUENCE_PATTERNS = [
  [/\bthen\b/i, "then"],
  [/→|->/, "arrow"],
  [/\b[A-Z][a-z]+ (?:to|and|&|\+) [A-Z][a-z]+\b/, "two named steps"],
  [/ [+&] /, "plus or ampersand"],
  [/\b[A-Z][a-z]+, [A-Z][a-z]+(?:, (?:and )?[A-Z][a-z]+)+/, "list of named steps"],
];
const STEP_RANGE = /\b(?:stations?|steps?|stages?|phases?)\s+\d+\s*[-–]\s*\d+/i;
const CYCLE_WORDS = /\b(?:loops?|retry|retries|iterat\w+|cycles?|repeat\w*|re-?runs?|until|back to|goes back|go back|returns? to|fix(?:es|ed)?)\b/i;
const FLOW_WORDS = /\b(?:pipelines?|flows?|workflows?|hand-?offs?)\b/i;
const ANY_DIAGRAM = /class="[^"]*\b(?:loop|track|flow|cycle)\b|<svg/;
const CYCLIC_DIAGRAM = /class="[^"]*\bcycle\b|<svg/;
const LEADING_NUMBER = /^[^A-Za-z0-9]*\d[\d,.]*|^\[[^\]]*\]$/;
const DENOMINATOR = /\b\d[\d,.]*\s*(?:of|\/)\s*\d|%|\b(?:window|since|between|days?|weeks?|months?|runs?|20\d\d)\b/i;
const MAINTAINER_TERMS = ["backstop", "our ci", "internal"];
const USAGE = `Usage: deck-critic.mjs [--terms a,b,c] DECK.html
Prints JSON [{slide, rule, text}]. Heuristic review prompts, not gates. Rules: duplicate-slide,
multi-step, process-no-diagram, cycle-not-drawn, proof-not-outcome, proof-no-window,
section-thin, story-order, maintainer-view. Silence one on a slide with data-critic-ok="rule".
--terms replaces the default maintainer-view terms (backstop, our ci, internal).
Exit: 0 clean, 1 findings, 2 usage`;

function main(args) {
  const termsFlag = args[0] === "--terms";
  const [file, ...extra] = termsFlag ? args.slice(2) : args;
  if (!file || extra.length || file.startsWith("-") || (termsFlag && !args[1])) {
    console.error(USAGE);
    return args[0] === "-h" || args[0] === "--help" ? 0 : 2;
  }
  const terms = termsFlag ? args[1].split(",") : MAINTAINER_TERMS;
  const findings = critiqueDeck(readFileSync(file, "utf8"), { terms });
  console.log(JSON.stringify(findings, null, 2));
  return findings.length === 0 ? 0 : 1;
}

export function critiqueDeck(html, { terms = MAINTAINER_TERMS } = {}) {
  const slides = splitSlides(html).map((slide, index) => parseSlide(slide, index + 1));
  const perSlide = slides.flatMap(slide => slideFindings(slide, terms));
  const found = [...duplicateFindings(slides), ...perSlide, ...deckFindings(slides)];
  return found.filter(finding => !isSuppressed(slides, finding));
}

function isSuppressed(slides, finding) {
  const slide = slides[finding.slide - 1];
  return Boolean(slide) && slide.suppressed.includes(finding.rule);
}

function slideFindings(slide, terms) {
  return [...multiStep(slide), ...processForm(slide), ...proofQuality(slide), ...maintainerView(slide, terms)];
}

function deckFindings(slides) {
  return [...thinSections(slides), ...storyOrder(slides)];
}

function multiStep(slide) {
  const hit = SEQUENCE_PATTERNS.find(([pattern]) => pattern.test(slide.headline));
  if (hit) return [finding(slide, "multi-step", `headline "${slide.headline}" joins steps (${hit[1]}); one idea per slide`)];
  const range = slide.label.match(STEP_RANGE);
  return range ? [finding(slide, "multi-step", `label "${range[0]}" covers several steps; one per slide`)] : [];
}

function processForm(slide) {
  const hasDiagram = ANY_DIAGRAM.test(slide.html);
  const flow = (slide.headline + " " + slide.prose).match(FLOW_WORDS);
  if (flow && !hasDiagram) return [finding(slide, "process-no-diagram", `"${flow[0]}" with no flow, loop, or track`)];
  const cycle = (slide.headline + " " + slide.prose).match(CYCLE_WORDS);
  if (!cycle || CYCLIC_DIAGRAM.test(slide.html)) return [];
  const drawn = hasDiagram ? "diagram is linear" : "no diagram";
  return [finding(slide, "cycle-not-drawn", `"${cycle[0]}" claims a cycle, ${drawn}; redraw as a loop`)];
}

function proofQuality(slide) {
  if (!isProof(slide)) return [];
  if (!hasOutcomeNumbers(slide)) return [finding(slide, "proof-not-outcome", "proof slide shows no numeric outcomes; proof is counts of right or wrong, with a denominator")];
  const context = slide.text + " " + slide.notes;
  return DENOMINATOR.test(context) ? [] : [finding(slide, "proof-no-window", "proof numbers lack a denominator or window")];
}

function isProof(slide) {
  const plain = !slide.classes.includes("hero") && !slide.classes.includes(SECTION);
  return /\b(?:proof|evidence)\b/i.test(slide.label) || (slide.classes.includes("dark") && plain);
}

function hasOutcomeNumbers(slide) {
  const datums = [...slide.html.matchAll(/<(?:b)[^>]*>([\s\S]*?)<\/b>/g)].map(m => m[1].replace(/<[^>]+>/g, "").trim());
  if (datums.some(value => LEADING_NUMBER.test(value))) return true;
  const [, ...rows] = tableRows(slide.html);
  const columns = Math.max(0, ...rows.map(row => row.length));
  return Array.from({ length: columns }, (_, col) => numericShare(rows, col)).some(share => share >= MIN_NUMERIC_SHARE);
}

function numericShare(rows, col) {
  const cells = rows.map(row => row[col] || "");
  return cells.filter(cell => LEADING_NUMBER.test(cell)).length / Math.max(1, cells.length);
}

function maintainerView(slide, terms) {
  const seen = (slide.headline + " " + slide.prose).toLowerCase();
  const hit = terms.map(term => term.trim().toLowerCase()).find(term => term && seen.includes(term));
  return hit ? [finding(slide, "maintainer-view", `"${hit}" reads as the maintainer's view; say what the audience gains or cut`)] : [];
}

function thinSections(slides) {
  return slides.flatMap((slide, index) => {
    if (!slide.classes.includes("section")) return [];
    const detail = slides.slice(index + 1).findIndex(next => next.classes.some(c => c === SECTION || c === HERO));
    const count = detail === -1 ? slides.length - index - 1 : detail;
    return count < MIN_DETAIL_SLIDES ? [finding(slide, "section-thin", `divider followed by ${count} detail slide(s); fold it into the neighbor`)] : [];
  });
}

function storyOrder(slides) {
  if (slides.length < MIN_STORY_SLIDES) return [];
  const problems = [];
  const proofAt = slides.findIndex(slide => slide.classes.includes("dark") && !slide.classes.includes("hero"));
  if (!slides[0].classes.includes("hero")) problems.push([slides[0], "slide 1 is not a hero"]);
  if (proofAt < 1 || proofAt >= PROOF_WINDOW) problems.push([slides[1], "no dark proof slide among slides 2-4"]);
  const solutionAt = slides.findIndex(slide => /class="compare"/.test(slide.html));
  if (solutionAt === -1 || solutionAt < proofAt) problems.push([slides[Math.max(proofAt, 0)], "no today-vs-goal slide after the proof"]);
  if (!slides[slides.length - 1].classes.includes("hero")) problems.push([slides[slides.length - 1], "last slide is not a hero ask"]);
  return problems.map(([slide, text]) => finding(slide, "story-order", text));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)));
