const SLIDE_SPLIT = /(?=<section class="slide)/;
const STOPWORDS = new Set(("the and for with that this from your you are not but all any can has have into more only one out per than then them they was were will what when who how why its our their use used via").split(" "));
const DIAGRAM_PARTS = /<div class="(?:stop|box)[^"]*">[\s\S]*?<\/div>/g;

export const stripMarkup = html => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
export const withoutCode = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "");

export function splitSlides(html) {
  return withoutCode(html).split(SLIDE_SPLIT).filter(part => part.startsWith("<section"));
}

export function parseSlide(html, number) {
  const heading = html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/);
  const small = heading ? heading[1].match(/<small[^>]*>([\s\S]*?)<\/small>/) : null;
  const eyebrow = html.match(/<p class="eyebrow">([\s\S]*?)<\/p>/);
  const text = stripMarkup(html);
  return {
    number,
    html,
    classes: (html.match(/<section class="([^"]*)"/) || [, ""])[1].split(" "),
    notes: (html.match(/data-notes="([^"]*)"/) || [, ""])[1],
    headline: heading ? stripMarkup(heading[1].replace(/<small[\s\S]*?<\/small>/g, "")) : "",
    label: stripMarkup((small ? small[1] : "") + " " + (eyebrow ? eyebrow[1] : "")),
    text,
    prose: stripMarkup(html.replace(DIAGRAM_PARTS, " ")),
    suppressed: (html.match(/data-critic-ok="([^"]*)"/) || [, ""])[1].split(/\s+/),
  };
}

export function tokens(text) {
  const words = text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || [];
  return new Set(words.filter(word => !STOPWORDS.has(word)));
}

export function diagramLabels(html) {
  const stops = [...html.matchAll(/<div class="stop[^"]*">[\s\S]*?<span>([^<]*)<\/span>/g)].map(m => m[1]);
  const boxes = [...html.matchAll(/<div class="box[^"]*">([^<]*)<\/div>/g)].map(m => m[1]);
  return [...stops, ...boxes].map(label => label.trim().toLowerCase()).filter(label => label && !label.startsWith("["));
}

export function tableRows(html) {
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)];
  return rows.map(([, row]) => [...row.matchAll(/<t([hd])[^>]*>([\s\S]*?)<\/t\1>/g)].map(m => stripMarkup(m[2])));
}

export function finding(slide, rule, text) {
  return { slide: slide.number, rule, text };
}
