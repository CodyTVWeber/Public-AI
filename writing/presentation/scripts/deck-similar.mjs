import { diagramLabels, tokens, finding } from "./deck-parse.mjs";

const MIN_TOKENS = 10;
const TEXT_CONTAINMENT = 0.75;
const LABEL_JACCARD = 0.8;
const MIN_LABELS = 3;
const NOTES_JACCARD = 0.5;
const NOTES_SHINGLE = 3;
const PERCENT = 100;

export function duplicateFindings(slides) {
  const found = [];
  slides.forEach((later, index) => {
    const earlier = slides.slice(0, index).map(slide => [slide, similarity(slide, later)]).find(([, why]) => why);
    if (earlier) found.push(finding(later, "duplicate-slide", `same as slide ${earlier[0].number}: ${earlier[1]}`));
  });
  return found;
}

function similarity(a, b) {
  return labelOverlap(a, b) || textOverlap(a, b) || notesOverlap(a, b);
}

function labelOverlap(a, b) {
  if (isTimelinePair(a, b)) return "";
  const first = diagramLabels(a.html);
  const second = diagramLabels(b.html);
  if (Math.min(first.length, second.length) < MIN_LABELS) return "";
  const score = jaccard(new Set(first), new Set(second));
  return score >= LABEL_JACCARD ? `same diagram labels (${percent(score)})` : "";
}

function isTimelinePair(a, b) {
  const sides = [a, b].map(slide => /class="track (today|goal)/.exec(slide.html)?.[1]);
  return sides.includes("today") && sides.includes("goal");
}

function textOverlap(a, b) {
  const score = containment(tokens(a.text), tokens(b.text));
  return score >= TEXT_CONTAINMENT ? `visible text overlap ${percent(score)}` : "";
}

function notesOverlap(a, b) {
  const score = jaccard(shingles(a.notes), shingles(b.notes));
  return score >= NOTES_JACCARD ? `notes overlap ${percent(score)}` : "";
}

function containment(a, b) {
  const smaller = Math.min(a.size, b.size);
  if (smaller < MIN_TOKENS) return 0;
  return [...a].filter(word => b.has(word)).length / smaller;
}

function jaccard(a, b) {
  const shared = [...a].filter(item => b.has(item)).length;
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

function shingles(text) {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  const out = new Set();
  for (let i = 0; i + NOTES_SHINGLE <= words.length; i++) out.add(words.slice(i, i + NOTES_SHINGLE).join(" "));
  return out;
}

function percent(value) {
  return `${Math.round(value * PERCENT)}%`;
}
