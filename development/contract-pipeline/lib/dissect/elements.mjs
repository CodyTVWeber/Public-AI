import {
  BULLET_RE, NUM_RE, SEC_RE, SUBSEC_RE, SUB_RE, isLowerLetter, isMinorHeading, isUpperTitle, joinWrapped,
} from "./text.mjs";

export function toElements(lines) {
  const elements = [];
  const context = { currentSection: 0 };
  let paragraph = [];
  for (const entry of lines) {
    if (entry.text.trim()) paragraph.push(entry);
    else {
      flushParagraph(paragraph, elements, context);
      paragraph = [];
    }
  }
  flushParagraph(paragraph, elements, context);
  return elements;
}

function flushParagraph(paragraph, elements, context) {
  let current = null;
  for (const entry of paragraph) current = updateLine({ entry, current, elements, context });
}

function updateLine({ entry, current, elements, context }) {
  const heading = subsectionElement(entry, context) ?? updateSection(entry, context);
  if (heading) {
    elements.push(heading);
    return null;
  }
  const item = listElement(entry);
  if (item) {
    elements.push(item);
    return item;
  }
  if (current === null || context.currentSection === 0 || startsGluedHeading(current, entry.text)) {
    return pushProse(entry, elements);
  }
  current.text = joinWrapped(current.text, entry.text);
  current.nlines = (current.nlines ?? 1) + 1;
  return current;
}

function subsectionElement({ line, text }, context) {
  const m = SUBSEC_RE.exec(text);
  const valid = m && context.currentSection && Number(m[1]) === context.currentSection && !".:".includes(m[3].trimEnd().at(-1));
  return valid ? { t: "sub", sec: Number(m[1]), n: Number(m[2]), title: m[3].trim(), line } : null;
}

function updateSection({ line, text }, context) {
  const m = SEC_RE.exec(text);
  const valid = m && isUpperTitle(m[2]) && Number(m[1]) > context.currentSection && m[2].trimEnd().at(-1) !== ".";
  if (!valid) return null;
  context.currentSection = Number(m[1]);
  return { t: "sec", n: context.currentSection, title: m[2].trim(), line };
}

function listElement({ line, text }) {
  const sub = SUB_RE.exec(text);
  if (sub) return { t: "subitem", text: sub[2].trim(), line };
  const bullet = BULLET_RE.exec(text);
  if (bullet) return { t: "bullet", text: bullet[2].trim(), line };
  const num = NUM_RE.exec(text);
  if (num) return { t: "num", label: num[2].replace(/^[.)( ]+|[.)( ]+$/g, ""), text: num[3].trim(), line };
  return null;
}

function startsGluedHeading(current, text) {
  return current.t === "prose" && current.nlines === 1 && isMinorHeading(current.text) && !isLowerLetter(text.trim()[0]);
}

function pushProse({ line, text }, elements) {
  const element = { t: "prose", text: text.trim(), raw: text, line, nlines: 1 };
  elements.push(element);
  return element;
}
